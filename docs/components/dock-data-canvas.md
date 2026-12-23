<!-- @author kongweiguang -->
# 分屏、树表与矢量画布

KPUI 提供三个**零内部 Feature、按需链接**的通用组件家族：如果项目不启用它们，编译时间和二进制体积开销严格为 `0`。

- **`kpui_dock`**（Feature: `dock`）：IDE 级多窗格分屏、标签页与布局快照序列化
- **`kpui_data`**（Feature: `data`）：虚拟树、50 万行数据表格模型与多选状态
- **`kpui_canvas`**（Feature: `canvas`）：保留式 2D 矢量画布、相机缩放平移与拾取

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", features = ["desktop", "gpu", "text-native", "kit", "dock", "data", "canvas"] }
```

## 1. `kpui_dock`：多窗格分屏与无损迁移

`DockTree` 让你像 VS Code 或 JetBrains IDE 一样组织左右/上下分屏、标签页切换、边缘折叠、面板最大化以及零 `serde` 依赖的二进制布局快照（`encode_snapshot` / `decode_snapshot`）：

- **`PanelId(NonZeroU64)`** 表示跨会话稳定的面板业务 ID，和运行期 `ScopeId` 解耦；
- 支持**活体 `ScopeId` 跨分屏迁移**：把编辑器或终端从左分屏拖到右分屏时，不会卸载重建，光标、滚动位置与会话状态原样保留；
- 支持按比例拖拽分割条（`set_split_ratio`）、边缘折叠记忆（`collapse_edge` / `restore_edge`）与单面板最大化（`maximize_panel` / `restore_maximize`）。

```rust
use kpui::dock::{DockTree, PanelId};
use kpui::prelude::*;

fn main() -> Result<(), kpui::dock::DockError> {
    let mut tree = DockTree::new();
    let root = tree.root();
    let Some(_panel) = PanelId::new(1) else { return Ok(()) };
    assert!(tree.node(root).is_some());
    assert!(tree.maximized().is_none());
    Ok(())
}
```

## 2. `kpui_data`：虚拟树与大数据表格

面向文件资源管理器、日志浏览器、数据库网格等海量数据场景：

- **`VirtualTree`**：支持百万级层级节点展开/折叠、扁平可见投影（`FlatTreeEntry`）、键盘导航（`TreeNavKey`）、内联重命名槽（`InlineRenameSlot`）与树选择状态；
- **`DataTableModel`**：支持列宽范围约束（`ColumnSpec::new(id, width, min, max)`）、冻结列（`with_frozen(true)`）、按列排序（`SortSpec` + `SortDirection`）以及按滚动视口切片的 `VisibleTableSlice`；
- **`TableSelection` / `TreeSelection`**：稳定绑定 `RowKey` 与 `CellCoordinate`，排序或过滤后选中态不漂移。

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

## 3. `kpui_canvas`：保留式 2D 矢量画布

适合做流程图、波形图、节点编辑器、架构拓扑图或交互式白板：

- **`RetainedCanvas`**：增量维护图元句柄（`RetainedPathId`），只更新发生变化的路径，无需每帧重交整张画布；
- **`CanvasCamera`**：内置以鼠标屏幕点为中心的平滑缩放（`zoom_at`）、平移（`pan`）、`world_to_screen` / `screen_to_world` 双向坐标转换与可见世界包围盒裁剪（`visible_world_bounds`）；
- **内置网格与拾取**：支持 `GridSpec` 背景网格与 `HitResult` 精确点选命中；
- **资源上限保护**：`CanvasLimits` 限制最大路径数与顶点数，避免异常数据拖垮内存。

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

下一步：[自定义扩展与插件沙箱](/components/extensibility-and-plugins/)。
