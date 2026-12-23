<!-- @author kongweiguang -->
# Dock, Data & Canvas

KPUI includes three **zero-internal-feature, opt-in** widget family crates. Unselected families add zero compile time and zero binary bytes.

- **`kpui_dock`** (feature: `dock`): IDE-grade split/tabbed docking and layout snapshots
- **`kpui_data`** (feature: `data`): virtual trees, 500k-row table models, and persistent selection
- **`kpui_canvas`** (feature: `canvas`): retained 2D vector canvas, camera zoom/pan, and hit picking

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", features = ["desktop", "gpu", "text-native", "kit", "dock", "data", "canvas"] }
```

## 1. `kpui_dock`: Split Panes & Live Scope Transfer

`DockTree` manages nested splits, tabs, edge collapsing, panel maximization, and zero-`serde` binary snapshots (`encode_snapshot` / `decode_snapshot`):

- **`PanelId(NonZeroU64)`** persists panel identity across restarts independently from runtime `ScopeId`.
- **Live `ScopeId` transfer**: moving a panel across split panes keeps its cursor, scroll offset, and live session intact without unmounting.
- Built-in split ratio updates, edge collapse memory, and panel maximize/restore.

```rust
use kpui::dock::{DockTree, PanelId};

fn main() -> Result<(), kpui::dock::DockError> {
    let tree = DockTree::new();
    let root = tree.root();
    let Some(_panel) = PanelId::new(1) else { return Ok(()) };
    assert!(tree.node(root).is_some());
    assert!(tree.maximized().is_none());
    Ok(())
}
```

## 2. `kpui_data`: Virtual Trees & Data Tables

- **`VirtualTree`**: flat visible projections (`FlatTreeEntry`), keyboard navigation (`TreeNavKey`), inline rename slots, and selection.
- **`DataTableModel`**: constrained columns (`ColumnSpec`), frozen columns, sorting (`SortSpec` / `SortDirection`), and viewport-sliced `VisibleTableSlice`.
- **`TableSelection` / `TreeSelection`**: stable `RowKey` and `CellCoordinate` bindings that survive sorting and filtering.

```rust
use kpui::data::{ColumnSpec, SortDirection, SortSpec};
use kpui::prelude::*;

fn main() -> Result<(), kpui::data::DataError> {
    let col = ColumnSpec::new(1, Px(220.0), Px(100.0), Px(600.0))?
        .with_title("File Name")
        .with_frozen(true);
    let sort = SortSpec::new(col.id(), SortDirection::Ascending);
    assert_eq!(col.title(), "File Name");
    assert!(col.is_frozen());
    assert_eq!(sort.column(), 1);
    Ok(())
}
```

## 3. `kpui_canvas`: Retained 2D Vector Canvas

- **`RetainedCanvas`**: incremental path management (`RetainedPathId`) without resubmitting unchanged geometry.
- **`CanvasCamera`**: cursor-anchored zoom (`zoom_at`), `pan`, `world_to_screen` / `screen_to_world`, and `visible_world_bounds` culling.
- **Grid & picking**: `GridSpec` background grids and `HitResult` picking, bounded by `CanvasLimits`.

```rust
use kpui::canvas::CanvasCamera;
use kpui::prelude::*;

fn main() -> Result<(), kpui::render::CanvasError> {
    let mut camera = CanvasCamera::new().with_zoom_limits(0.25, 8.0)?;
    camera.pan(40.0, -20.0)?;
    camera.zoom_at(Point::new(Px(200.0), Px(150.0)), 1.5)?;
    let screen = camera.world_to_screen(Point::new(Px(10.0), Px(10.0)));
    assert!(camera.screen_to_world(screen).is_some());
    Ok(())
}
```

Next: [Extensions & Plugins](/en/components/extensibility-and-plugins/).
