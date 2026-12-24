<!-- @author kongweiguang -->
# 布局与虚拟列表

KPUI 吸收了 C 语言 `Clay` 的零分配几何求解思想，不引入庞大的 CSS 布局引擎（零 `taffy`、零 `stylo`），用五阶段单调收敛管线精确覆盖桌面工作台常见的横竖排布、主/交叉轴对齐、自动折行、弹性分配与分数 DPI 对齐。

## 1. 五阶段约束布局

```mermaid
flowchart LR
    P1["1. 内在宽度 (自底向上)"] --> P2["2. 宽度分配 & 断点注水 (自顶向下)"]
    P2 --> P3["3. 文本折行 & 列回流高度回算"]
    P3 --> P4["4. 对齐摆布 & 共享边 DPI 吸附"]
    P4 --> P5["5. 世界坐标 & 脏区合并"]
```

- **共享边像素吸附（Shared-Edge Snapping）**：在 125%、150%、175% 等 Windows 缩放下对累积边界坐标统一吸附，杜绝面板间 1px 白缝。
- **确定性缓存（`LayoutDeps`）**：约束与依赖未变的子树直接复用上次 `LayoutBox`。
- **安全极值上限**：坐标边界受 `MAX_LAYOUT_EXTENT_PX`（`2^24 Px`）保护。

## 2. 完整 `LayoutStyle` 枚举速查

### `DisplayMode`（7 种排布模式）

| 模式 | 说明 |
| --- | --- |
| `FlexRow`（默认） | 水平弹性流式排布 |
| `FlexCol` | 垂直弹性流式排布 |
| `Stack` | Z 轴堆叠容器 |
| `Absolute` | 父容器局部绝对定位（脱离常规流） |
| `Overlay` | 浮层同区域覆盖容器 |
| `Scroll` | 视口裁剪滚动容器 |
| `Custom(LayoutAlgoId)` | 接入自定义 `LayoutAlgorithm` 扩展 |

### `Sizing`（6 种尺寸约束）

| 约束 | 说明 |
| --- | --- |
| `Fixed(Px)` | 固定逻辑像素尺寸 |
| `Percent(f32)` | 占父可用空间百分比（如 `0.5` = 50%） |
| `FitContent`（默认） | 贴合子内容内在尺寸 |
| `MinMax { min, max }` | 贴合内容并钳制在闭区间 |
| `Grow { weight, min, max }` | 按权重参与注水分配剩余空间 |
| `AspectRatio(f32)` | 按 `width / height` 由交叉轴推导 |

### 对齐与滚动条槽策略

- **`JustifyContent`（主轴 6 种）**：`Start`（默认）、`End`、`Center`、`SpaceBetween`、`SpaceAround`、`SpaceEvenly`
- **`AlignItems`（交叉轴 5 种）**：`Start`、`End`、`Center`、`Stretch`（默认）、`Baseline`
- **`ScrollGutterPolicy`（3 种）**：`Reserved`（默认，预留防抖）、`Overlay`（悬浮半透明）、`AutoFirstPass`（最多重测一次）

```rust
use kpui::kit::{AlignItems, JustifyContent};
use kpui::prelude::*;

fn main() {
    let toolbar = LayoutStyle::new()
        .with_display(DisplayMode::FlexRow)
        .with_width(Sizing::Percent(1.0))
        .with_height(Sizing::Fixed(Px(44.0)))
        .with_padding(Edges::all(Px(8.0)))
        .with_gap(Px(10.0))
        .with_justify_content(JustifyContent::SpaceBetween)
        .with_align_items(AlignItems::Center)
        .with_scroll_gutter(ScrollGutterPolicy::Reserved);

    assert_eq!(toolbar.justify_content(), JustifyContent::SpaceBetween);
    assert_eq!(toolbar.align_items(), AlignItems::Center);
}
```

## 3. 自定义布局算法（`LayoutAlgorithm`）

需要瀑布流、仪表盘网格或编辑器标尺布局时，实现 `kpui_layout::LayoutAlgorithm`（`measure` + `arrange`），并通过 `DisplayMode::Custom(id)` 接入，自动享受 `LayoutDeps` 缓存与共享边 DPI 对齐。

## 4. 百万行可变高虚拟列表

通过 **`realize_viewport`** 与 **`RowSource`** 只具象化“可见行 + 少量 overscan”对应的 `Scope`：

- 每行绑定 **`RowKey(NonZeroU64)`** 业务主键，增删或排序时不丢焦点与选中态；
- 数据源通过单调修订号 `RowChange` 增量通知高度变化；
- 若探测行数超过 `3 × (visible + overscan)`，诊断器自动报 `KUI014` 性能告警。

开箱即用的多列数据表与虚拟树请见 [分屏、树表与矢量画布](/components/dock-data-canvas/)。

下一步：[文本排版与中文输入法](/ui/text-input-and-ime/)。
