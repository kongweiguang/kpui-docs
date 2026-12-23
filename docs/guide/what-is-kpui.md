<!-- @author kongweiguang -->
# 架构总览与设计哲学

KPUI 的诞生源于对现有 12 个主流 Rust UI 框架（`GPUI`、`GPUI Fast`、`GPUI Kit`、`CPUI`、`Makepad`、`Slint`、`Xilem`、`Floem`、`Iced`、`Blitz`、`Ribir`、`Egui`）以及跨语言标杆系统（C `Clay`、Jetpack Compose `SlotTable`、Flutter `Impeller`）的源码级复盘与工程权衡。

## 1. 第一性原理：消除抽象税与全树扫描

决定一个复杂桌面软件（如 IDE 工作台、高频终端、数据可视化工具）是否真正丝滑的根本指标，不是跑分 Demo 里的峰值三角形吞吐，而是：

**一次局部业务状态变化所引发的全链路 CPU 与 GPU 工作量，是否严格收敛于它在屏幕上的真实视觉与语义影响范围——而绝不随窗口总节点数线性恶化。**

传统 Rust GUI 普遍面临三重困境：
1. **纯即时模式全树重跑**（`Egui` / `CPUI`）：每帧甚至每次点击需要遍历整窗数千节点，前端构建与测量开销随总界面复杂度线性增长。
2. **深层泛型单态化与重依赖膨胀**（`Xilem` / `Iced` / `GPUI`）：20 层嵌套泛型视图不仅让编译器报错长达百行、`.text` 代码段暴涨，引入 `wgpu + naga + icu_*` 更直接把空窗可执行文件推高至 20～50 MB。
3. **动态借用与同步重入崩溃**（`Floem` / `GPUI`）：遍地 `Rc<RefCell<...>>` 或动态实体租借，一旦在渲染/布局中途遭遇 Windows 模态缩放循环或输入法同步回调重入 `WndProc`，极易触发运行时 Panic。

## 2. KPUI 的五大结构支柱

```mermaid
flowchart LR
    State["多域事务 Store & Tx"] --> Slot["SlotPagePool (32B Slot + ScopePayloadBank)"]
    Slot --> Rec["父局部对账 ReconcileKey -> 持久 NodeId"]
    Rec --> Layout["五阶段约束布局 + 动态 B+Tree VirtualIndex"]
    Layout --> Scene["驻留 RenderChunk + RenderOp 屏障合批"]
    Scene --> HAL["Direct3D 11 AOT (.cso) / 64x64 L1-Tile SIMD CPU"]
```

1. **Agent-First 单态化分页槽表（`SlotPagePool` + `ScopePayloadBank`）**：
   - 砍掉一切讨好手写习惯的过程宏、`'a` 生命周期传染与每行 `Box<dyn Fn>` 堆闭包。
   - 每个挂载作用域（`ScopeId`）独占 `64 KiB` 页池中的连续 32 字节纯整型 `Slot` 切片与配套动态载荷页（`ScopePayloadBank`），经 `ReconcileKey { scope, parent, key }` 对账映射到持久代际 `NodeId`，局部增删绝不引发跨子树偏移搬移。
2. **Tier-1 零依赖共享样式层（`kpui_style`）**：
   - 将享元 `StyleTable`、`Palette` 与 `ColorVal` 下沉至仅依赖 `kpui_types` 的 Tier-1 层，既根除了布局引擎与高层组件库之间的循环依赖，又支持 O(1) 调色板版本切换换肤。
3. **薄原生图形 HAL、AOT 着色器与合成屏障**：
   - 参考 Flutter `Impeller`，构建期通过 `kpui_shader_build` 将 HLSL 离线编译并剥离为 `< 60 KB` 的 `.cso` 字节码，直驱 `Direct3D 11 + DirectComposition`（`WS_EX_NOREDIRECTIONBITMAP` + `FLIP_SEQUENTIAL`）；搭配 `RenderOp` 显式合成屏障、帧栅栏 `ResourceLease` 与可独立编译的 `64×64`（`16 KiB` 常驻 L1）SIMD 纯 CPU 后端。
4. **零内置大字典的双轨排版与单一事实源 `Arc<ParagraphLayout>`**：
   - 桌面生产态直连操作系统 `DirectWrite`（**0 KB** 捆绑字典与字库），无头测试态切换 `PinnedPortable`（`HarfRust + Skrifa` 固定字体清单）。
   - 测量、折行、绘制、光标双向亲和力命中、IME 候选框定位与 `KUI004` 裁切检查 100% 共享唯一不可变 `Arc<ParagraphLayout>`（`ParagraphMetrics` 仅为其派生测量摘要），严格区分排版步进 `advance_bounds` 与真实笔墨 `ink_bounds`。
5. **开闭扩展家族与零截图因果自检（`KUI001–KUI025`）**：
   - 内核封闭，通过八大开放扩展家族对外无侵入开放；内置无头 `TestHost`、`KUI015` 三大独立等价预言机与 `#[track_caller]` 因果诊断器，让纯文本 AI Agent 毫秒级闭环定位 UI 缺陷。

## 3. 生态分仓战略与实施状态说明

> **当前 M2 实施基线**：`M1 + M2` 已实装并固定到 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`。工作区共有 **28 个包**（24 个库 Crate + 2 个外部 CLI 工具 + 2 个示例包：`hello_counter`、`stress_10k_240hz`）。`WP-07b` 三预言机、M3 与 M5 功能仍按路线图推进。

| WP-15 实测门禁 | 精确结果 |
| --- | --- |
| `stress_10k_240hz.exe` 静态剥离 PE | `260,096 B`（上限 `2,500,000 B`）；`.text 204,800 B`、`.rdata 46,080 B`、`.pdata 6,656 B`、`.data 672 B` |
| 10k 节点峰值堆 | `2,270,727 B`（上限 `3,145,728 B`）= 结构 `1,550,468 B` + 文本缓存 `0 B` + 暂存峰值 `720,259 B` |
| 温态分配 | `alloc_count = 0`，`steady_alloc_bytes = 0`；预热 `60` 帧，采样 `1,000` 帧 |
| 帧延迟 | `p50 = 0.1 us`、`p95 = 0.2 us`、`p99 = 0.2 us`、`p99.9 = 0.3 us`（`p95` 门限 `<= 1,150 us`）|

KPUI 生态由三个职责完全正交的独立开源仓库组成：

| 开源仓库 | 核心职责 | 当前工程状态 |
| --- | --- | --- |
| [`kongweiguang/kpui`](https://github.com/kongweiguang/kpui) | 纯粹的高性能 Rust 原生 UI 框架（**28 包：24 库 + 2 外部 CLI 工具 + 2 示例**，零编辑器业务耦合） | **M2 已实现**（锚定上方兼容 SHA）；`WP-07b` 三预言机、M3（IME / 虚拟化 / 组件族）与 M5（SIMD CPU / WARP / MCP）仍规划中 |
| [`kongweiguang/kpui-docs`](https://github.com/kongweiguang/kpui-docs) | 官方中英双语 VitePress 文档站（16×2 路由）与 `/llms.txt` AI 知识库 | 随 `kpui` 里程碑同步验证更新 |
| [`kongweiguang/kode`](https://github.com/kongweiguang/kode) | 基于 `kpui` 公开扩展点构建的超轻量开源代码编辑器与 ConPTY 终端工作台 | 待 M5 框架与文档总验收后启动（M4） |

下一步建议直接阅读 [快速开始](/guide/quickstart) 与 [心智模型：身份对账与相位机](/guide/mental-model)。
