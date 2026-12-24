<!-- @author kongweiguang -->
# 分割条、滚动条与图标光标

本页介绍 `kpui::kit` 的布局辅助控件（**`Splitter`**、**`Scrollbar`**），并集中说明 KPUI 当前的**图标、系统光标（`CursorIcon`）与资源/图像能力现状**。

## 1. `Splitter`（可拖拽分割条）

位置归一化到 `0.0..=1.0`，自动钳制越界值并**忽略 `NaN` / `Inf` 等非有限输入**，底层由 `kpui_base::SplitterBase` 管理指针捕获。

| 方法 | 作用 |
| --- | --- |
| `Splitter::new()` / `Default::default()` | 在中点 `0.5` 创建分割条 |
| `.with_position(f32)` / `.set_position(f32)` | 设置归一化位置（自动钳制并忽略非有限值） |
| `.position()` | 读取当前位置 |
| `.pointer_down(window, owner, button, origin)` | 开始捕获拖拽并返回 `Option<CaptureLease>` |
| `.pointer_move(position)` | 更新拖拽坐标并返回是否处于拖拽态 |
| `.emit(writer, key, style)` | 发射分割条容器槽 |

## 2. `Scrollbar`（归一化滚动条）

与平台滚动机制解耦的纯数值滑块模型，同样自动钳制 `0.0..=1.0` 并忽略非有限值。

| 方法 | 作用 |
| --- | --- |
| `Scrollbar::new()` / `Default::default()` | 在起点创建滚动条 |
| `.with_viewport_fraction(f32)` / `.set_viewport_fraction(f32)` | 设置滑块可见比例 |
| `.set_offset(f32)` / `.offset()` | 设置与读取滚动进度 |
| `.emit(writer, key, style)` | 发射滚动条轨道容器槽 |

## 3. 图标、光标与资源能力现状

::: info 如实说明：内置 SVG 图标库暂未随核心打包
为了守住 `<= 2.5 MB` 极小发行体积与零重依赖目标，KPUI **目前没有内置捆绑类似 Lucide 的 SVG 图标枚举包或通用图片解码库**。未来计划以独立可选的资源包形式按需引入。
:::

以下是**当前已内置可用**的四种方案：

| 需求 | 当前可用 API | 适用场景 |
| --- | --- | --- |
| **系统鼠标光标** | `kpui::platform::CursorIcon`（12 种内置） | 悬停链接、文本输入、拖拽分割条、调整窗口大小 |
| **图标字体 / 字符图标** | `kpui::kit::IconButton::new(icon, label)` | Windows `Segoe Fluent Icons`、Nerd Font 码点或 Unicode 符号（强制附带可读 `label`） |
| **树行 / 节点资源句柄** | `kpui::types::AssetId` | 为 `kpui_data::FlatTreeEntry` 等列表/树节点关联自定义资源 ID |
| **自定义矢量图标 / 图形** | `kpui::canvas::RetainedCanvas` + `CanvasPath` | 在画布中绘制分辨率无关的矢量图形与图表 |
| **外部图像 / 视频纹理** | `kpui::render::ExternalSurface`（RGBA / NV12） | 通过受检 `SurfaceLease` 零拷贝导入外部渲染表面 |

### 内置 12 种系统光标（`CursorIcon`）

| 枚举变体 | 外观含义 |
| --- | --- |
| `CursorIcon::Default` | 默认箭头 |
| `CursorIcon::Pointer` | 手型（可点击按钮/链接） |
| `CursorIcon::Text` | I 型文本输入光标 |
| `CursorIcon::Grab` / `Grabbing` | 抓取 / 正在拖动 |
| `CursorIcon::EwResize` / `NsResize` | 水平 / 垂直调整大小（分割条） |
| `CursorIcon::NeswResize` / `NwseResize` | 对角调整窗口大小 |
| `CursorIcon::NotAllowed` | 禁止操作 |
| `CursorIcon::Wait` | 等待 / 忙碌 |
| `CursorIcon::Hidden` | 隐藏光标 |

## 完整可编译示例

```rust
use kpui::kit::{IconButton, Scrollbar, Splitter};
use kpui::platform::{CursorIcon, PlatformCommand};
use kpui::prelude::*;

fn main() {
    let splitter = Splitter::new().with_position(1.5);
    assert_eq!(splitter.position(), 1.0);

    let mut scrollbar = Scrollbar::new().with_viewport_fraction(f32::NAN);
    scrollbar.set_offset(0.35);
    assert_eq!(scrollbar.viewport_fraction(), 1.0);
    assert_eq!(scrollbar.offset(), 0.35);

    let icon_btn = IconButton::new("\u{E710}", "Add Item");
    assert_eq!(icon_btn.label(), "Add Item");

    let window = WindowId::from_raw((1_u64 << 32) | 1);
    let _resize_cursor = PlatformCommand::SetCursor {
        window,
        cursor: CursorIcon::EwResize,
    };

    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;
    splitter.emit(&mut writer, NodeKey::from_str("lc/splitter"), style);
    scrollbar.emit(&mut writer, NodeKey::from_str("lc/scrollbar"), style);
    icon_btn.emit(&mut writer, NodeKey::from_str("lc/add"), style);
    assert!(writer.finish().is_ok());
}
```

下一步：[无样式底座与交互](/components/headless-and-interaction/)。
