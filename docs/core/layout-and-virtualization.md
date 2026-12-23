<!-- @author kongweiguang -->
# 五阶段约束布局、共享边 DPI 对齐与动态百万行虚拟化

`kpui_layout` 吸收了 C 语言 `Clay` 的零分配几何求解思想，在不引入庞大 CSS 引擎（零 `taffy`、零 `stylo`）的前提下精确覆盖现代桌面工作台布局，并通过 `LayoutAlgorithm: Debug + Send + Sync + 'static`（`ArrangeCtx::place_child(&mut self, child, rect: Rect<Px>)`）与 `RowSource` 扩展家族对复杂二维网格与百万行可变高集合完全开放。

::: info 实现状态说明
- **M1 + M2 已实现**（兼容基线 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`）：五阶段断点注水布局、累积 `f64` 共享边吸附，以及由共享 `AppRuntime` 执行的布局管线。
- **WP-07a 已实现**：`TestHost` 与 KUI015 Oracle 1；`WP-29a` 标量参考光栅器也已就绪。
- **M3 仍规划**：动态 B+Tree `VirtualIndex`、`RowChange` 驱动更新与调度器受控虚拟行具象化。M5 的 `WP-29b` SIMD CPU 和 WARP 快路径仍规划中。
:::

## 1. 五阶段单调收敛管线与分段线性断点注水求解

为了精确解开“水平行内自动折行文本的高度反过来依赖分配宽度与基线对齐”的数据依赖，被标脏的布局子树按五个微阶段顺序收敛：

| 阶段 | 遍历方向 | 核心计算职责 | 短路与收敛保障 |
| --- | --- | --- | --- |
| **1. Intrinsic Inline** | 自底向上 | 汇总 `Fit` 与 `Grow(min=auto)` 节点的最小/最大内在宽度；`Fit` 容器内的 `Percent` 子节点按其 `min_content` 参与撑开父容器 | `Fixed` 容器与未脏子树常数短路 |
| **2. Inline Allocation** | 自顶向下 | 扣除 `Fixed` / `Percent` 与 `gap` 后分配 `Grow` 主轴空间。采用**分段线性断点注水求解器（Piecewise-Linear Breakpoint Water-Filling Solver）**求解 $x_i = \operatorname{clamp}(b_i + \lambda w_i, \min_i, \max_i)$ | 输入与输出指纹未变时常数短路 |
| **3. Content Wrap** | 叶子节点 | 以敲定的精确宽度向 `kpui_text` 查询不可变 `Arc<ParagraphLayout>`（获取折行总高与首末行基线） | 单行或无文本容器零开销跳过 |
| **4. Block Allocation** | 底向上→顶向下 | 汇总高度、分配 `Column` 方向 `Grow`、`Align::Baseline` 对齐；`Scroll(Auto)` 采用无状态 `AutoFirstPass` 单帧最多 1 次宽度重收敛 | 循环依赖检测器拦截死环并报 `KUI011` |
| **5. Placement & Snap** | 自顶向下 | 计算局部与世界变换、裁剪表、**累积 `f64` 共享边物理像素对齐**，并同步产出 `KUI002–KUI007` 几何事实 | 纯平移子树仅改 `TransformId` |

### 为什么必须使用分段线性断点注水法？

如果贪心地“先把第一轮低于 `min` 的子项永久冻结”，在**混合上下界约束（Mixed `min` / `max`）**下会产生失真结果：
- 考察 3 个等权重（`w = 1`、基础尺寸 `0`）子节点瓜分 `100 px`，约束分别为 **`[min=40, max=10, free]`**：
- 若首轮按 `33.33 px` 先把第 1 项冻结在 `40 px`，会错误得出 `[40, 10, 50]`；实际上当第 2 项在 `max=10` 饱和后，剩余 `90 px` 由第 1 项与第 3 项等权平分（`45 >= 40`），第 1 项根本不再触及下界！
- KPUI 按单调参数 $\lambda$ 精确求解分段线性断点方程 $x_i = \operatorname{clamp}(b_i + \lambda w_i, \min_i, \max_i)$：对 **`[min=40, max=10, free]`** 精确输出 **`[45, 10, 45]`**，对多梯度上限 **`[max=10, max=28, max=30, free]`** 精确输出 **`[10, 28, 30, 32]`**。

### 16 字节 `LayoutMemo` 与 `LayoutDeps` 全指纹几何防火墙

每个存活节点并行维护 32 字节 `LayoutBox` 与 16 字节 `LayoutMemo { input_fingerprint: u64, output_fingerprint: u32, parent_observed: u16, self_deps: u16 }`。唯有父节点观测到的**全部 9 类几何输出通道**（宽、高、最小/最大内在宽、首末基线、书写方向、滚动条可见性与自定义输出）与上一版本完全一致时，向上 `DirtyFlags::MEASURE` 传播才原地截断，直接降级为 `DirtyFlags::PAINT | DirtyFlags::DAMAGE`。

## 2. 累积 `f64` 共享边分数 DPI 对齐（`ScaleFactor::snap_partition_edges`）

在 Windows `125%`（`1.25x`）或 `150%`（`1.5x`）分数缩放显示器上，不仅“独立对 `(x, width)` 四舍五入”会产生 1px 白缝，**即便相邻面板各自把 `f32` 的 `(origin, origin + size)` 提升到 `f64` 独立对齐，十进制浮点尾数误差仍会在半像素边界处撕裂出 1 像素裂缝**！

实证反例（`scale = 1.25`）：
- 左面板 `A.origin.x = 0.7_f32, A.width = 0.5_f32`，右面板 `B.origin.x = 1.2_f32`；
- 独立转换时：`(0.7_f32 as f64 + 0.5_f32 as f64) * 1.25 = 1.4999999850988388 -> 1`，而 `(1.2_f32 as f64) * 1.25 = 1.5000000596046448 -> 2`，**中间直接漏出 `[1, 2)` 整整 1 个物理像素！**
- 此外，Rust 标准库 `.round()` 会将 `-0.5` 向远离零舍入为 `-1`，破坏负坐标平移单调性，而规范算子 `floor(v + 0.5)` 将 `-0.5` 映射为 `0`（间隔恒定为 1px）。

因此 KPUI 通过 **`ScaleFactor::snap_partition_edges`** 在父容器分割处以**单条累积 `f64` 坐标链 + 平移单调算子 `snap(v) = floor(v + 0.5)`** 一次性解出全部共享物理整数边界，再将相邻整数边界直接赋予左右子面板：

$$\text{edge}_k = \left\lfloor \left(L_p + \sum_{j=0}^{k-1} w_j\right) \cdot s + 0.5 \right\rfloor, \quad \text{device\_width}_k = \text{edge}_{k+1} - \text{edge}_k$$

最末子项的右边界强制锚定父容器已对齐物理右边缘，从代数上保证任意分数缩放与十进制逻辑宽度下**相邻面板 `right[k] == left[k + 1]`，零裂缝、零重叠**。

## 3. 内联目录 B+Tree 百万行虚拟化（`VirtualIndex`）

静态 `index / 256` 数组分块无法承受任意位置的前插与删除（前插 1 行即令后续所有块的稀疏实测高度页整体错位），而如果为每个 16B 叶子单独配一条 24B 内部指针记录，100 万行仅第一层父分支就会额外消耗 `3,907 × 24 = 93,768 B`，突破 `< 76 KiB` 结构预算。M3 的实现目标采用**紧凑内联目录变占空比 B+Tree `VirtualIndex`**：

```mermaid
flowchart TD
    Root["内联目录汇聚层 (123 × 16B 内部摘要 + 64B 根头 = 2,032 B)"]
    Root --> L1["Leaf 0..N (128..=256 行, BlockSummary 16B; 257 行均衡初始化为 [129, 128])"]
    Root --> L2["插入满 256 行时均衡分裂 128+129; 删除低于 128 行时借位或合并"]
    L1 -.按需绑定.-> P1["240 页有界 LRU 实测高度池 (每页 [f32; 256] + 32B 位图 + 页头, 总计 255,360 B < 256 KiB)"]
```

### 核心不变量与精确字节账本

1. **百万行（`1,000,000` 行）精确内存分账**：
   - **初始紧凑叶子摘要**：`3,907 × 16 B = 62,512 B`（**`~61.0 KiB`**）；
   - **内联汇聚目录层**：`123 × 16 B + 64 B = 2,032 B`（省去冗余逐叶 24B 包装节点），**完整 100 万行初始 B+Tree 总内存精确为 `64,544 B`（`~63.0 KiB < 76 KiB`）**！
   - **有界 LRU `f32` 实测覆写页池**：固定容量 **`240` 页**（每页含 `1,024 B` `[f32; 256]` 高度 + `32 B` 位图 + 页纪元元数据，整池总占用 **`255,360 B < 256 KiB`**）。
2. **均衡尾叶初始化与摘除后 `RowChange::Move` 坐标约定**：
   - 初始化 `total_rows >= 128` 时严格维持每叶 `128..=256` 最小占有率不变量：例如 **`257` 行均衡切分为 `[129, 128]`**（绝不产出违背最小占有率的 `[256, 1]` 碎片尾叶）。
   - `RowChange::Move { from, to, count }` 统一冻结为**摘除后（Post-Removal）目标下标语义**：先从序列移除 `[from .. from + count)`，再插入至移除后序列的 `to` 位置（`0 <= to <= old_len - count`）；版本断层或越界立即触发 `KUI023` 并安全回退全表重置。
   - 当某覆写页从 `240` 页 LRU 池淘汰时，原子同步重置该叶 `BlockSummary.total_height`、更新祖先内联目录前缀和并补偿 `ScrollAnchor`，确保前缀和检索与叶内偏移误差恒为 `0.0 px`。
3. **调度器受控行具象化与 `DocPx(f64)` 视口局部投射**：
   - 调度器在 `Phase::Layout` 内以有界内部步骤具象化 `[scroll_top - overscan .. scroll_bottom + overscan]` 可见行（上限 2 轮，超预算报 `KUI014`）；累积滚动偏移全程保持 `f64`，经 `(row_doc_y - scroll_top) as f32` 投射至视口局部空间，在 3,000 万像素深处保持 `< 0.0001 px` 亚像素稳定。
