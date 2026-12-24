<!-- @author kongweiguang -->
# 组件总览

这一页是 KPUI 全部**内置桌面控件、声明式构建器、无样式交互原子、按需大型组件族与系统资源能力**的总目录，方便你快速查到“现在有什么、怎么引入、去哪页看完整代码”。

## 1. 声明式快捷构建器（`kpui::kit::SlotWriterExt`）

| 方法 | 说明 | 详情页 |
| --- | --- | --- |
| `column` / `hstack` | 竖向 / 横向容器闭包构建器（自动闭合） | [按钮与选择控件](/components/buttons-and-selection/) |
| `label` | 单条带样式文本叶子节点 | [视图、事件与状态](/ui/views-and-state/) |
| `button` | 容器 + 文本并绑定 `BoundAction` 点击事件 | [按钮与选择控件](/components/buttons-and-selection/) |

## 2. `kpui_kit` 内置桌面控件（15 个，默认开启）

| 分类 | 控件清单 | 详情页 |
| --- | --- | --- |
| **按钮与选择（6）** | `Button`、`IconButton`、`Checkbox`（含三态 `Mixed`）、`RadioOption`、`ToggleSwitch`、`ShortcutBadge` | [按钮与选择控件](/components/buttons-and-selection/) |
| **输入与表单（3）** | `TextInput`（IME + 撤销 + 脱敏）、`SearchInput`、`DropdownSelect` | [输入框与表单控件](/components/inputs-and-forms/) |
| **浮层与反馈（4）** | `Menu`（环绕导航）、`ModalShell`、`CommandPaletteShell`、`Toast`（4 种 `ToastKind`） | [菜单、弹窗与提示反馈](/components/overlays-and-feedback/) |
| **布局辅助（2）** | `Splitter`（NaN 安全钳制）、`Scrollbar`（归一化滑块） | [分割条、滚动条与图标光标](/components/layout-controls/) |

## 3. 无样式交互底座（`kpui_base`）与按需组件族

| 模块 / Feature | 核心能力 | 详情页 |
| --- | --- | --- |
| **`kpui_base`（默认包含）** | `ButtonBase` / `CheckboxBase` / `ToggleBase` / `TabBase` / `MenuItemBase` / `SplitterBase`、`FocusNavigator`、`FocusTrap`、`ChordKeymap`、`OverlayStack`、`AnchoredPositioner`、`DragDropCoordinator` | [无样式底座与交互](/components/headless-and-interaction/) |
| **`kpui_dock`（`dock`）** | `DockTree` 嵌套分屏、标签页、边缘折叠记忆、最大化与二进制快照 | [分屏、树表与矢量画布](/components/dock-data-canvas/) |
| **`kpui_data`（`data`）** | `VirtualTree`、50 万行 `DataTableModel`、冻结列、排序与稳定选择 | [分屏、树表与矢量画布](/components/dock-data-canvas/) |
| **`kpui_canvas`（`canvas`）** | `RetainedCanvas` 2D 矢量路径、`CanvasCamera` 平移缩放与拾取 | [分屏、树表与矢量画布](/components/dock-data-canvas/) |

## 4. 能力边界与图标/图片现状

| 能力 | 当前状态 | 说明 |
| --- | --- | --- |
| **系统光标（12 种）** | 已内置 | `kpui::platform::CursorIcon`（箭头、手型、I 型、抓取、调整尺寸等） |
| **图标字体 / 字符图标** | 已内置 | `IconButton::new(icon, label)` 支持系统图标字体码点与可读无障碍标签 |
| **自定义矢量图形 / 图标** | 已内置（`canvas`） | `kpui::canvas::RetainedCanvas` + `CanvasPath` |
| **外部纹理 / 视频表面** | 已内置 | `kpui::render::ExternalSurface`（受检 RGBA / NV12 `SurfaceLease`） |
| **渐变与 9-slice 阴影** | 已内置 | `PaintStyle::with_vertical_gradient`、`Elevation`（6 档）+ 256 KiB 阴影缓存 |
| **内置 SVG 图标库（如 Lucide）** | 规划中（按需） | 为保持核心 `<= 2.5 MB`，暂未捆绑 SVG 图标集或图片解码器 |
| **内置代码编辑器 / 终端** | 独立仓 | 位于 [kpui-rs/kode](https://github.com/kpui-rs/kode)，基于 KPUI 公开扩展点构建 |

## 快速组合示例

```rust
use kpui::kit::{Button, DropdownSelect, SearchInput, SlotWriterExt, Toast, ToastKind};
use kpui::prelude::*;

fn main() {
    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;

    let save = Button::new("Save");
    let search = SearchInput::new();
    let select = DropdownSelect::new(vec!["Dark".to_owned(), "Light".to_owned()]).with_selected(0);
    let toast = Toast::new("Ready").with_kind(ToastKind::Info).with_duration_ms(2000);

    writer.column(NodeKey::from_str("catalog/root"), style, |ui| {
        ui.hstack(NodeKey::from_str("catalog/bar"), style, |ui| {
            save.emit(ui, NodeKey::from_str("catalog/save"), style);
            search.emit(ui, NodeKey::from_str("catalog/search"), style);
            select.emit(ui, NodeKey::from_str("catalog/select"), style);
        });
        toast.emit(ui, NodeKey::from_str("catalog/toast"), style);
    });

    assert!(writer.finish().is_ok());
}
```
