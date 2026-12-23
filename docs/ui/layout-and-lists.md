<!-- @author kongweiguang -->
# 布局与虚拟列表

KPUI 吸收了 C 语言 `Clay` 的零分配几何求解思想，不引入庞大的 CSS 布局引擎（零 `taffy`、零 `stylo`），用五阶段单调收敛管线精确覆盖桌面工作台常见的横竖排布、自动折行、弹性分配与分数 DPI 对齐。

## 1. 五阶段约束布局

当“水平行里放了一段会自动折行的文字，它的高度反过来决定父容器高度”时，单趟遍历很难一次算准。KPUI 按五个阶段收敛：

```mermaid
flowchart LR
    P1["1. 内在宽度 (自底向上)"] --> P2["2. 宽度分配 & 断点注水 (自顶向下)"]
    P2 --> P3["3. 文本折行 & 高度回算"]
    P3 --> P4["4. 位置摆布 & 共享边 DPI 吸附"]
    P4 --> P5["5. 世界坐标 & 脏区合并"]
```

- **共享边像素吸附（Shared-Edge Snapping）**：在 125%、150%、175% 等 Windows 常见分数缩放下，相邻两个面板如果各自对宽度 `round()`，中间就会出现 1px 白缝或抖动。KPUI 对**累积边界坐标**统一吸附，保证相邻边始终严丝合缝。
- **确定性布局缓存（`LayoutDeps`）**：如果一个子树收到的约束和依赖内容没变，直接复用上次的 `LayoutBox`，跳过整个子树的重算。
- **安全极值上限**：坐标边界受 `MAX_LAYOUT_EXTENT_PX`（`2^24 Px`）保护，防止超大虚拟滚动区出现 `f32` 精度崩塌。

## 2. 自定义布局算法（`LayoutAlgorithm`）

需要瀑布流、仪表盘网格、思维导图或编辑器标尺布局时，可以实现 `kpui_layout::LayoutAlgorithm` 并在样式中指定对应的 `LayoutAlgoId`：

- `measure(&self, ctx: &mut MeasureCtx, constraints: Constraints) -> Result<MeasuredSize, LayoutError>`
- `arrange(&self, ctx: &mut ArrangeCtx, size: Size<Px>) -> Result<(), LayoutError>`（通过 `ctx.place_child(child, rect)` 放置子节点）

不需要修改框架内核，所有自定义算法都享受同一套 `LayoutDeps` 缓存与 DPI 对齐能力。

## 3. 百万行可变高虚拟列表

长日志、大文件、数据库表格等场景下，绝对不能一次性创建所有行的 UI 节点。KPUI 提供 **`realize_viewport`** 与 **`RowSource`** 契约：

- 只具象化“当前视口可见行 + 少量 overscan”对应的 `Scope`；
- 每行通过 **`RowKey(NonZeroU64)`** 绑定业务主键，前插、删除或排序时不会丢失滚动位置、选中态和焦点；
- 数据源增删行时，通过带单调修订号的 `RowChange` 通知框架更新局部高度索引；
- 无头测试中如果探测或测量的行数超过 `3 × (visible + overscan)`，诊断器会自动抛出 `KUI014` 性能告警，防止退化为全量扫描。

如果你需要开箱即用的多列数据表格或文件树，请直接看 [分屏、树表与矢量画布](/components/dock-data-canvas/) 中的 `kpui_data`。

下一步：[文本排版与中文输入法](/ui/text-input-and-ime/)。
