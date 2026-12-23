<!-- @author kongweiguang -->
# Layout, Virtual Lists & Text / IME

Contents: Five-pass constraint layout, `LayoutDeps` & shared-edge DPI snapping, dynamic B+Tree `VirtualIndex` & `realize_viewport`, dual-track text (`DirectWrite` / `PinnedPortable`), `Arc<ParagraphLayout>` SSOT, memory budgets, and `TextSession` CJK IME.

## 1. Five-Pass Constraint Layout

KPUI uses a Clay-inspired monotonic solver (zero `taffy`, zero `stylo`):
1. Intrinsic widths (bottom-up)
2. Width distribution (top-down water-filling flex solver)
3. Text wrap & intrinsic heights
4. Placement & cumulative `f64` **shared-edge DPI snapping**
5. World transforms & exact `i128`-area non-overlapping `DamageRect` merging

Key invariants:
- **Shared-edge snapping**: Adjacent panes snap cumulative edge coordinates via `floor(cum_edge_f64 * scale_f64 + 0.5)` once, eliminating 1px seams at `125%`, `150%`, and `175%` scaling.
- **Coordinate domain**: Finite bounds capped at `kpui_types::MAX_LAYOUT_EXTENT_PX` (`2^24 Px`).
- **Memo firewall**: `LayoutDeps` records exact geometry dependencies; unchanged subtrees reuse cached 32-byte `LayoutBox` outputs.
- **Struct sizes**: `LayoutBox` = `32 B`, `LayoutMemo` = `16 B`, `BlockSummary` = `16 B` (compile-time asserted).

## 2. Million-Row Variable-Height Virtual Lists

Use `kpui::layout::VirtualIndex` + `RowSource` + `kpui::realize_viewport` for huge logs, code files, and tables. Never allocate a flat `Vec<f32>` of row heights or use static `index / 256` chunking.

- **`BlockSummary` (16 B)**: Compact leaf summaries of `128..=256` rows per block (`3,907` blocks = `62,512 B` for 1,000,000 rows).
- **`VirtualIndex`**:
  - `new(total_rows, estimated_height: DocPx)` / `with_revision(total_rows, estimated_height, rev)`
  - `row_count()`, `total_height() -> DocPx`, `doc_y_of_row(row)`, `row_at_offset(DocPx) -> Option<(u64, DocPx)>`, `row_height(row)`
  - `pin_visible_leaves(range)`, `on_width_changed()`, `reset_from_source(&source)`
  - Errors map to `KUI023` (revision gap, out-of-bounds change, source mismatch) or `KUI002` (invalid height/bounds).
- **`RowChange`** (monotonic revision deltas): `Insert { at, count }`, `Remove { at, count }`, `Move { from, to, count }` *(where `to` is the **post-removal** coordinate)*, `Update { at, count }`, `Reset`.
- **`realize_viewport(&mut index, &source, &mut measurer, request)`**:
  - Realizes outward from `ScrollAnchor` until viewport height + `overscan_rows` are covered.
  - Enforces `MAX_VIRTUAL_NESTING = 2`, `MIN_ROW_HEIGHT_PX = 1.0`, and `O(W)` probing budgets (`KUI014` warns above `3 × (visible + overscan)`).

```rust
use kpui::layout::{RowSource, ScrollAnchor, VirtualIndex};
use kpui::prelude::*;
use kpui::{RealizeRequest, RowMeasurer, realize_viewport};

struct DemoSource(u64);

impl RowSource for DemoSource {
    fn revision(&self) -> Revision { Revision(0) }
    fn row_count(&self) -> u64 { self.0 }
    fn key_at(&self, index: u64) -> Option<RowKey> {
        (index < self.0).then(|| RowKey::new(index + 1)).flatten()
    }
    fn index_of(&self, key: RowKey) -> Option<u64> {
        let raw = key.value();
        (1..=self.0).contains(&raw).then(|| raw - 1)
    }
    fn estimated_height(&self) -> DocPx { DocPx(24.0) }
}

struct FixedMeasurer(f32);

impl RowMeasurer for FixedMeasurer {
    fn realize_and_measure(&mut self, _row_index: u64, _row_key: Option<RowKey>) -> Option<f32> {
        Some(self.0)
    }
}

fn main() -> Result<(), kpui::RealizeError> {
    let source = DemoSource(1_000_000);
    let mut index = VirtualIndex::new(source.row_count(), source.estimated_height())
        .map_err(kpui::RealizeError::IndexUpdate)?;
    let anchor = ScrollAnchor::new(500, source.key_at(500), DocPx(0.0), DocPx(12_000.0));
    let req = RealizeRequest::new(anchor, 120.0, 2, 0);
    let result = realize_viewport(&mut index, &source, &mut FixedMeasurer(24.0), req)?;
    assert!(result.coverage_complete());
    assert!(result.rows().len() >= 5);
    Ok(())
}
```

## 3. Dual-Track Text & `Arc<ParagraphLayout>` SSOT

| Profile | Crate / Feature | Purpose |
| --- | --- | --- |
| `TextProfile::Native` | `kpui_text_windows` (`text-native`, default on Windows) | OS DirectWrite shaping & fallback with 0 KB bundled fonts or ICU tables |
| `TextProfile::PinnedPortable` | `kpui_text_portable` (`text-portable`) | Deterministic cross-platform metrics for `TestHost` & headless CI |

- **Single source of truth**: Measurement, painting, hit-testing, IME candidate placement, and `KUI004` clipping diagnostics share one immutable `Arc<ParagraphLayout>`.
- **`advance_bounds` vs `ink_bounds`**: Use `advance_bounds` for layout placement; use `ink_bounds` (includes italic overhang and AA fringes) for dirty-rect tracking `old_ink ∪ new_ink`.
- **Bounded memory ledgers**: Default compact UI text cache (`resident + externally_pinned + cache_in_flight`) `<= 768 KiB`; shared transient reservation ledger `<= 256 KiB` (`TextError::BudgetExhausted` -> `KUI017`).
- **10-D glyph registry**: `GlyphKeyRegistry` hands out collision-free `GlyphCacheId` handles; `kpui_scene` retains logical `RetainedGlyph`, never raw physical atlas UVs.

## 4. `TextSession` & Safe CJK IME Handling

`kpui_text::session::TextSession` guards composition transactions with monotonic `ImeSessionId` and `Revision` checks (`KUI022`):
- **Cancel restores original selection**: If composition replaced selected text and is canceled, bytes and selection endpoints restore atomically.
- **UTF-16 boundary safety**:
  - `kpui::text::clamp_utf16_to_char_boundary(text, offset_utf16)` snaps downward to a valid UTF-8 scalar boundary (for display clamping).
  - `kpui::text::validate_utf16_range(text, start_utf16, end_utf16)` strictly rejects inverted ranges, out-of-bounds indices, and split surrogate pairs (`TextError::SurrogateMidpointUtf16` / `InvalidUtf16Range`).
- **Sensitive fields**: Mark password/token inputs with `InputFlags::SENSITIVE` on `kpui::kit::TextInput` so diagnostics and `kpui_mcp` emit `"[REDACTED]"`.

```rust
use kpui::text::session::{Selection, TextSession};
use kpui::text::{TextError, TextRange, validate_utf16_range};

fn main() -> Result<(), TextError> {
    // Strict UTF-16 range check handles CJK + surrogate-pair emoji safely.
    let sample = "中🚀文";
    assert_eq!(validate_utf16_range(sample, 1, 3)?, TextRange::new(3, 7));
    assert!(validate_utf16_range(sample, 2, 3).is_err());

    let mut session = TextSession::new("hello");
    session.set_selection(Selection::new(0, 5))?;
    let sid = session.session_id();
    session.begin_composition(sid)?;
    session.update_composition(sid, None, "你好", None)?;
    session.cancel_composition(sid)?;
    assert_eq!(session.text(), "hello");

    session.begin_composition(sid)?;
    session.update_composition(sid, None, "world", None)?;
    session.commit_composition(sid, "world")?;
    assert_eq!(session.text(), "world");
    assert!(session.undo());
    assert_eq!(session.text(), "hello");
    Ok(())
}
```
