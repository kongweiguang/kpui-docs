<!-- @author kongweiguang -->
# Optional Widget Families (`dock`, `data`, `canvas`)

Contents: Zero-internal-feature opt-in rule; `kpui::dock` (`DockTree`, `PanelId`, snapshots, live `ScopeId` transfer); `kpui::data` (`VirtualTree`, `FlatTreeEntry`, `DataTableModel`, `ColumnSpec`, `SortSpec`); `kpui::canvas` (`RetainedCanvas`, `CanvasCamera`, `RetainedPathId`, `HitResult`).

All three family crates (`crates/families/{kpui_dock, kpui_data, kpui_canvas}`) have **empty `[features]` tables**. Enable them solely via the `kpui` facade (each implies `kit`):

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", features = ["desktop", "gpu", "text-native", "kit", "dock", "data", "canvas"] }
```

Unselected families add zero compile time and zero binary bytes.

## 1. `kpui::dock` — Multi-Pane Splits, Tabs & Snapshots

- **`PanelId(NonZeroU64)`**: persistent session-independent panel identity (`PanelId::new(raw) -> Option<PanelId>`, `value()`). Distinct from runtime `ScopeId`.
- **`DockTab`**: private-field builder `DockTab::new(panel_scope: ScopeId, title_id: u32).with_panel_id(panel_id)`. Reparenting moves the mount slot without unmounting or losing component state.
- **`DockTree`**: `new()`, `root()`, `node(id) -> Option<&DockNode>`, `set_root_tabs(tabs)`. Nodes are `DockNode::{Empty, Tabs { tabs, active }, Split { axis, ratio, first, second }}` with `SplitAxis::{Horizontal, Vertical}` and `DockEdge::{Left, Right, Bottom}`.
- **Persistence** (zero `serde`): `encode_snapshot`, `decode_snapshot`, `restore_from_snapshot` with `DockSnapshot`, `PanelDescriptor`, `SnapshotNode`, `SnapshotNodeKind`, and `CollapsedEdgeMemory`.

```rust
use kpui::dock::{DockError, DockTab, DockTree, PanelId, SplitAxis};
use kpui::prelude::*;

fn main() -> Result<(), DockError> {
    let mut tree = DockTree::new();
    let root = tree.root();
    let Some(panel_id) = PanelId::new(1) else {
        return Ok(());
    };
    let tab = DockTab::new(ScopeId::INVALID, 100).with_panel_id(panel_id);
    tree.set_root_tabs(vec![tab]);

    assert_eq!(tab.panel_id(), Some(panel_id));
    assert!(tree.node(root).is_some());
    let _axis = SplitAxis::Horizontal;
    Ok(())
}
```

## 2. `kpui::data` — Virtual Trees & Data Tables

- **`VirtualTree`** (implements `kpui::layout::RowSource`):
  - `new()`, `with_estimated_height(DocPx)?`, `projection()`, `visible() -> &[FlatTreeEntry]`, `selection() -> &TreeSelection`, `node(RowKey)`, `last_edit_batch()`.
  - Supports `TreeEditBatch`, `TreeNavKey`, and `InlineRenameSlot`.
- **`FlatTreeEntry`**: private-field builder `FlatTreeEntry::new(row_key).with_icon(AssetId).with_depth(u16).with_expanded(bool).with_has_children(bool)`.
- **`DataTableModel`**:
  - `ColumnSpec::new(id, width, min_width, max_width)?` (validates finite `min <= width <= max`), `.with_title(str)`, `.with_frozen(bool)`.
  - `SortSpec::new(column_id, SortDirection::{Ascending, Descending})`, `SortKey::{Signed, Unsigned, Float, Text, Boolean}`.
  - `VisibleTableSlice`, `VisibleTableRow`, `DataTableRow`, `TableSelection`, `TableSelectionState`, `CellCoordinate`.

```rust
use kpui::data::{ColumnSpec, DataError, FlatTreeEntry, SortDirection, SortSpec, VirtualTree};
use kpui::prelude::*;

fn main() -> Result<(), DataError> {
    let tree = VirtualTree::with_estimated_height(DocPx(22.0))?;
    assert_eq!(tree.row_count(), 0);
    assert_eq!(tree.estimated_height(), DocPx(22.0));

    if let Some(row_key) = RowKey::new(42) {
        let entry = FlatTreeEntry::new(row_key)
            .with_depth(1)
            .with_expanded(true)
            .with_has_children(true);
        assert_eq!(entry.depth(), 1);
        assert!(entry.is_expanded());
        assert!(entry.has_children());
    }

    let col = ColumnSpec::new(1, Px(220.0), Px(100.0), Px(600.0))?
        .with_title("File Name")
        .with_frozen(true);
    let sort = SortSpec::new(col.id(), SortDirection::Ascending);
    assert!(col.is_frozen());
    assert_eq!(sort.column(), 1);
    Ok(())
}
```

## 3. `kpui::canvas` — Retained 2D Vector Canvas

- **`RetainedCanvas`**: generational storage (`RetainedPathId`, 20-bit slot + 12-bit generation) with bounded limits (`CanvasLimits`).
  - `new()`, `with_limits(CanvasLimits)`, `insert_path(CanvasPath)? -> RetainedPathId`, `update_path(id, path)? -> u64`, `remove_path(id)?`.
- **`CanvasCamera`**: cursor-anchored zoom (`with_zoom_limits(min, max)?`, `zoom_at(Point<Px>, factor)?`, `pan(dx, dy)?`, `world_to_screen(Point<Px>)`, `screen_to_world(Point<Px>) -> Option<Point<Px>>`).
- **Helpers**: `CanvasPath`, `PathSegment`, `GridSpec`, `HitResult`.

```rust
use kpui::canvas::{CanvasCamera, RetainedCanvas, RetainedPathId};
use kpui::prelude::*;

fn main() -> Result<(), kpui::render::CanvasError> {
    let _canvas = RetainedCanvas::new();
    assert!(!RetainedPathId::INVALID.is_valid());

    let mut camera = CanvasCamera::new().with_zoom_limits(0.25, 8.0)?;
    camera.pan(40.0, -20.0)?;
    camera.zoom_at(Point::new(Px(200.0), Px(150.0)), 1.5)?;
    let screen = camera.world_to_screen(Point::new(Px(10.0), Px(10.0)));
    assert!(camera.screen_to_world(screen).is_some());
    Ok(())
}
```
