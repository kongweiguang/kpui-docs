<!-- @author kongweiguang -->
# Dual-Profile Typography, `Arc<ParagraphLayout>` SSOT & CJK IME

Typography and CJK Input Method Editors (IMEs) separate toy toolkits from production desktop software—and frequently add 4–6 MB of binary bloat when frameworks bundle static `icu_*` segmentation and normalization dictionaries. KPUI achieves zero dictionary bloat and subpixel fidelity through `TextBackend: Debug + Send + Sync + 'static`, `ParagraphLayout::build_checked`, and the transactional `TextSession` IME state machine.

::: info Implementation Status
- **M1 + M2 implemented** (compatible baseline `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`): `DirectWrite` and `PinnedPortable` share `Arc<ParagraphLayout>` across the runtime's layout and scene pipeline.
- **WP-07a implemented**: `TestHost` and KUI015 Oracle 1; the `WP-29a` scalar reference rasterizer is available.
- **M3 remains planned**: the `TextSession` CJK IME transaction engine, `ime_session_id` handling, and related native synchronous snapshots; full three-oracle `WP-07b` verification is also pending.
:::

## 1. Dual-Profile `TextBackend` Strategy & Concurrency Contract

| Dimension | `TextProfile::Native` (Production Desktop Default) | `TextProfile::PinnedPortable` (Headless CI & Portable) |
| --- | --- | --- |
| **Implementation Crate** | `kpui_text_windows` | `kpui_text_portable` |
| **Shaping & Fallback** | OS-resident `DirectWrite` (system-wide CJK/Emoji fallback + coding ligatures `->`, `!=`) | `HarfRust` + `Skrifa` + version- and license-pinned micro test font manifest |
| **Bundled Blobs** | **0 KB** (~180 KB thin COM glue only) | Compiled exclusively under `kpui_test` or `text-portable`; `0 B` in default Windows `.exe` |
| **Concurrency & Determinism** | `supports_background_shaping() -> true`, 8-step lock-free shaping around `std::sync::RwLock` | **100% bit-exact cross-OS line breaking and outline rasterization** |

```rust ignore
pub trait TextBackend: core::fmt::Debug + Send + Sync + 'static {
    fn profile(&self) -> TextProfile;

    /// Declares whether `layout_paragraph` may run concurrently on worker threads.
    fn supports_background_shaping(&self) -> bool;

    fn layout_paragraph(
        &self,
        request: &ParagraphRequest,
    ) -> Result<Arc<ParagraphLayout>, TextError>;

    fn rasterize(&self, request: &GlyphRasterRequest) -> Result<GlyphBitmap, TextError>;
}
```

## 2. Single Source of Truth: `Arc<ParagraphLayout>` & `ParagraphLayout::build_checked`

KPUI forbids measuring text with one routine, painting with a second, and hit-testing with a third. `TextBackend::layout_paragraph(&ParagraphRequest)` returns **one canonical immutable `Arc<ParagraphLayout>`**; `ParagraphMetrics` is strictly its lightweight **derived measurement summary** (`layout.metrics() -> &ParagraphMetrics`)!

To preserve strict Open-Closed Principle (OCP) extensibility without exposing raw public fields, `ParagraphLayout` provides the checked public constructor **`ParagraphLayout::build_checked`**. External `TextBackend` implementations supply their own shaped `PositionedGlyphRun`s, visual line tables, BiDi embedding levels, grapheme cluster boundaries, and caret maps, which `build_checked` validates for hard-break splitting, UTF-8 scalar monotonicity, and `ink_bounds` containment before minting `Arc<ParagraphLayout>`.

```mermaid
flowchart TD
    Req["ParagraphRequest (SharedText + Default Family/Size/Locale/Features + Multi-Span TextSpanStyle + Scale)"]
    Req --> Backend["TextBackend::layout_paragraph() -> ParagraphLayout::build_checked(...)"]
    Backend --> SSOT["Canonical SSOT: Arc<ParagraphLayout>"]
    SSOT --> C1["kpui_layout: Reads metrics().advance_bounds & first/last baselines"]
    SSOT --> C2["kpui_scene: Extracts Q6 GlyphCacheId runs & unions ink_bounds damage"]
    SSOT --> C3["TextSession / HitTest: All-run bidi caret affinity hit-testing & selection rects"]
    SSOT --> C4["kpui_diagnostics: Verifies KUI004 unexpected ink/advance clipping"]
```

### Key `ParagraphLayout` Contracts

1. **Multi-Style Inline Spans (`TextSpanStyle`) & Hard-Line Breaks**: Supports mixed syntax-highlighting colors, weights/slants, OpenType features, and inline code fonts in one paragraph; `\n`, `\r\n`, `U+2028`, and `U+2029` split visual lines unconditionally even when `WrapMode::NoWrap` is active (trailing `"a\n"` produces a second empty visual line).
2. **`advance_bounds` vs Overhang-Safe `ink_bounds`**:
   - `advance_bounds` drives sibling flow placement in `kpui_layout`.
   - `ink_bounds` encloses italic overhangs (e.g., italic *`f`* extending 2–5 px past advance width), ligatures, and combining marks—used for `DamageRect` dirty regions so moving carets never leave 1px ink trails.
3. **Bidi & Multi-Run Caret Affinity Maps**:
   - At soft wraps or LTR/RTL transitions, one UTF-8 offset maps to two visual caret coordinates. Hit testing inspects all visual runs on a line using `logical_to_visual` / `visual_to_logical` maps with `CaretAffinity` (`Upstream` vs `Downstream`) and extended grapheme cluster boundaries.
4. **Unified `Q6` (`1/64 px`) Physical Raster Size & Complete Cache Keys**:
   - `GlyphRasterKey`, `ShapeKey`, and `ParagraphKey` standardize on **`Q6` (`26.6` fixed-point, `1/64` physical pixel `round(em_px * scale * 64)`)** raster sizes and include every layout-affecting input—default font family, default size, locale, OpenType features, synthetic weight/italic slant, and 4-phase horizontal subpixel offset (`0..4`)—preventing stale hits across italic spans or mixed-DPI moves.
5. **Six-Tier Dual-Ledger Byte-Bounded Caches (`768 KiB` Default Cap)**:
   - `TextCacheLedger` accounts for both **LRU-resident bytes (`resident_bytes`)** and **externally `Arc`-pinned paragraphs (`externally_pinned_bytes`)**. The default desktop profile `TextCacheBudget::compact_ui()` caps total live text cache memory at **`786,432 B` (`768 KiB`)** within the `3.00 MiB` 10k-node framework heap budget (expandable to `~2.69 MiB` under explicit `workbench()` configuration).

## 3. Production CJK IME `TextSession`: Selection Recovery & `ime_session_id`

The M3 `kpui_text::TextSession` target will centralize Unicode editing and CJK composition edge cases (reporting malformed ranges or stale sessions as `KUI022`):

1. **Revision-Checked UTF-16 <-> UTF-8 & Grapheme Navigation**:
   - Validates incoming Win32 TSF/IMM32 UTF-16 ranges against document `Revision`, rejects split surrogate pairs, and steps cursor navigation across complete extended grapheme clusters (such as 25-byte ZWJ emoji sequences).
2. **Exact Selection Preservation on IME `Cancel` & Atomic Undo**:
   - Starting composition over an active selection snapshots the replaced text and range: intermediate `UpdateComposition` edits never pollute `Undo`; pressing `Esc` (**IME `Cancel`**) **restores the exact original replaced text and selection highlight**; only final `CommitComposition` records one atomic `EditTransaction`.
3. **`ime_session_id` Deduplication & `CPS_CANCEL` Focus-Loss Cleanup**:
   - Monotonic `ime_session_id` tokens filter duplicate post-commit notifications and reject stale cross-focus callbacks (`KUI022`); focus loss (`WM_KILLFOCUS`) or tab close finalizes the session and invokes `ImmNotifyIME(..., CPS_CANCEL)` to clear OS underlines.
4. **Lock-Free `CommittedTextSnapshot` for Synchronous `WM_IME_REQUEST`**:
   - Every layout or scroll update publishes the physical caret exclusion rect to a double-buffered UI-thread snapshot so synchronous `WM_IME_REQUEST(IMR_QUERYCHARPOSITION)` queries return immediately with zero locks and zero kernel re-entry.
