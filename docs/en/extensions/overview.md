<!-- @author kongweiguang -->
# Eight Open Extension Families & SOLID Patterns

KPUI enforces systems-grade **SOLID and Open-Closed Principle (OCP)** discipline: core engine crates (`kpui_kernel`, `kpui_style`, `kpui_layout`, `kpui_scene`) remain closed to domain-specific modification, while downstream applications—including the standalone [Kode](https://github.com/kongweiguang/kode) editor workbench—extend capabilities exclusively through **eight canonical open extension families**.

::: info Implementation Status
- **`v0.1` Compiled Contract Baseline**: Complete frozen trait signatures across all eight open extension families (`LayoutAlgorithm`, `ComponentDriver`, `CanvasPainter`, `RenderPass`, `ExternalSurface`, `TextBackend`, `PlatformHost` + `PlatformPopupHost`, `PluginTransport` + host `validate_spec_chunk`) verified by an external consumer integration fixture.
- **`M1–M3 / M6` Engine Implementation Target**: Full runtime scheduler execution wiring and shared cross-backend behavioral conformance test suites.
:::

## 1. The Canonical Eight Open Extension Families

Each extension family pairs a primary open trait with focused supporting contracts. All context arguments (`MeasureCtx`, `ArrangeCtx`, `PrepareCtx`, `MountCtx`) keep fields private so future capabilities never break downstream implementers:

| # | Extension Family | Owning Crate | Frozen Signature, Bounds & Supporting Contracts | Primary Extension Scenarios |
| --- | --- | --- | --- | --- |
| **1** | **`LayoutAlgorithm`** | `kpui_layout` | `LayoutAlgorithm: Debug + Send + Sync + 'static`: `measure(&self, &mut MeasureCtx, Constraints) -> Result<MeasuredSize, LayoutError>` + `arrange(&self, &mut ArrangeCtx, Size<Px>) -> Result<(), LayoutError>` via `ArrangeCtx::place_child(&mut self, child, rect: Rect<Px>)`, plus `RowSource` / post-removal `RowChange` | CSS Grid, masonry, node-graph auto-layout, and custom million-row virtual data models |
| **2** | **`ComponentDriver`** | `kpui_kernel` | `type Props: PartialEq + 'static; type State: StoreState; type Msg: 'static;` + 7 lifecycle hooks `mount / on_props_changed / update / emit / paint_scene / ime_cursor_area / unmount` (`StoreState` guarantees rollback and `KUI015` Oracle 1 reconstruction) | Heavy stateful widgets owning piece tables, syntax lexers, or PTY grids (e.g., [Kode](https://github.com/kongweiguang/kode) editors and terminals) |
| **3** | **`CanvasPainter`** | `kpui_render` | `CanvasPainter: Debug + Send + Sync + 'static`: `paint(&self, &mut CanvasCtx) -> Result<(), CanvasError>` + `paint_bounds(&self) -> Rect<Px>` (paired with `kpui_canvas` `RetainedPathId`) | Retained 2D vector geometry in content space (commit graphs, waveforms, charts) with matrix-only pan/zoom |
| **4** | **`RenderPass`** | `kpui_render` | `RenderPass: Debug + Send + Sync + 'static`: `requirements() -> PassRequirements` + `prepare` + `encode` + `on_device_lost` (with `kpui_shader_build` offline `.cso` & non-`Clone` linear `ResourceLease`) | Custom build-time AOT GPU shader pipelines with automatic D3D11 device-loss recovery |
| **5** | **`ExternalSurface`** | `kpui_render` | `ExternalSurface: Debug + Send + Sync + 'static`: `acquire(&mut self, &mut ImportCtx) -> Result<SurfaceLease, SurfaceError>` + `content_version() -> Revision` + `is_opaque() -> bool` | Zero-copy hardware video frames, shared D3D11/DXGI textures, and embedded native child surfaces |
| **6** | **`TextBackend`** | `kpui_text` | `TextBackend: Debug + Send + Sync + 'static`: `profile()` + `supports_background_shaping()` + `layout_paragraph(&ParagraphRequest) -> Result<Arc<ParagraphLayout>, TextError>` (built via `ParagraphLayout::build_checked`) + `Q6` (`1/64 px`) `rasterize` | Swapping OS-native `DirectWrite` (`0 KB` bundled blobs), deterministic `PinnedPortable` CI shaping, or custom shapers |
| **7** | **`PlatformHost` & `PlatformPopupHost`** | `kpui_platform` | Window lifecycle, event loop, 0-idle waiting, `PlatformPopupHost` (`placement_mode`, `available_screen_room`, `show_popup`, `update_popup`, `hide_popup`), paired with `kpui_render::RenderBackend` consuming `kpui_scene::FramePlan` | Win32 + DirectComposition, headless `TestHost`, and future macOS Metal / Linux Wayland backends |
| **8** | **`PluginTransport`** | `kpui_ext` | `send` / `try_receive` / `shutdown` byte transport paired with **non-bypassable host-owned `validate_spec_chunk`** enforcing `40B SpecChunkHeader + 32B SpecNodeRecordV1 + 16B SpecActionRecordV1 + UTF-8 pool` exact frame length | Out-of-process IPC workers and Wasm sandboxes (validation is strictly host-owned, never plugin-supplied) |

```mermaid
flowchart TD
    App["Downstream Applications & Kode Workbench"]
    App --> F1["1. LayoutAlgorithm + RowSource (kpui_layout)"]
    App --> F2["2. ComponentDriver<Props, State: StoreState, Msg> (kpui_kernel)"]
    App --> F3["3. CanvasPainter -> Result<(), CanvasError> (kpui_render)"]
    App --> F4["4. RenderPass + AOT .cso (kpui_render)"]
    App --> F5["5. ExternalSurface -> Result<SurfaceLease, SurfaceError> (kpui_render)"]
    App --> F6["6. TextBackend -> ParagraphLayout::build_checked (kpui_text)"]
    App --> F7["7. PlatformHost + PlatformPopupHost + RenderBackend (kpui_platform/render)"]
    App --> F8["8. PluginTransport -> Host validate_spec_chunk (kpui_ext)"]
```

## 2. Systems-Rust SOLID Without OOP Bloat

- **S · Single Responsibility**: Persistent data lives in flat arenas (`SlotPagePool`, `StyleTable`, `LayoutStore`, `SceneStore` producing `FramePlan`) processed by unidirectional passes, with every `.rs` source file capped at `<= 500` lines and zero `mod.rs`.
- **O · Open-Closed Principle**: New heavy widgets, shaders, transports, and OS backends plug into the eight families above with zero kernel `match` edits, enforced continuously by an external integration test fixture.
- **L · Liskov Behavioral Subtyping**: Shared conformance suites verify every backend against uniform invariants (e.g., `ink_bounds` encloses all non-zero alpha pixels across both `Native` and `PinnedPortable` text backends).
- **I · Interface Segregation**: Phase-specific capability tokens (`&ReadCtx`, `&mut SlotWriter`, `&mut Tx`, `&mut MeasureCtx`, `&mut ArrangeCtx`) enforce legal operations at compile time.
- **D · Dependency Inversion**: `kpui_render` consumes `kpui_scene::FramePlan` unidirectionally; high-level crates never reference `HWND`, `ID3D11Device`, or `DirectWrite`.

## 3. SemVer Evolution & Seven-Category Type Discipline

To prevent minor feature additions from breaking downstream user code, every public KPUI type belongs to one of seven explicit categories:

1. **Fixed Binary ABI Records** (`Slot(32B)`, `LayoutBox(32B)`, `LayoutMemo(16B)`, `ActionBinding(16B)`, `BlockSummary(16B)`): `#[repr(C)]` with compile-time `size_of` and `align_of` assertions; cross-process wire schemas (`SpecChunkHeader(40B)`, `SpecNodeRecordV1(32B)`, `SpecActionRecordV1(16B)`) use explicit little-endian byte encoding.
2. **Validated Mathematical Primitives** (`Px`, `DocPx`, `DevicePx`, `ScaleFactor`, `Affine2D`): Checked finite arithmetic and `-0.0 -> +0.0` canonicalization before hashing.
3. **Evolving Seam Configurations (Seam Builder Pattern)** (`WindowConfig`, `TestConfig`, `Budget`, `PassRequirements`, `CapabilityPolicy`): **Private fields + `new()` + consuming `with_<field>(mut self, val) -> Self` builders + plain/`is_*`/`has_*` getters**, enforcing `max-fn-params-bools = 1`.
4. **Immutable Output Snapshots** (`ParagraphLayout`, `FramePlan`, `Diagnostic`, `ResolvedStyle`): Private fields with read-only accessors and `#[non_exhaustive]` on growing enums.
5. **Opaque Generational & Linear Handles** (`ScopeId`, `NodeId`, `RouteId`, `RowKey(NonZeroU64)`, non-`Clone` linear `ResourceLease`): Encapsulated representations rejecting forged zero sentinels and premature cloned releases.
6. **Open Extension Traits**: The eight extension families listed above.
7. **Sealed Internal Helper Traits**: Framework-internal helper traits (such as `ActionPayload: sealed::Sealed`) use `sealed::Sealed` so internal method additions remain SemVer-compatible.

Explore the extension deep dives next:
- [Style Layer, Headless Base & Kit](/en/extensions/headless-base-and-kit)
- [Custom Canvas, Shaders & Surfaces](/en/extensions/custom-canvas-and-shaders)
- [SpecChunk v1 Plugin Sandbox](/en/extensions/plugin-sandbox)
