<!-- @author kongweiguang -->
# 架构总览与设计哲学

KPUI 的诞生源于对现有 12 个主流 Rust UI 框架（`GPUI`、`GPUI Fast`、`GPUI Kit`、`CPUI`、`Makepad`、`Slint`、`Xilem`、`Floem`、`Iced`、`Blitz`、`Ribir`、`Egui`）以及跨语言标杆引擎（C `Clay`、Jetpack Compose `SlotTable`、Flutter `Impeller`）的深度源码级复盘。

## 第一性原理：消除抽象税与全树扫描

决定一个大型桌面软件（如 IDE 工作台、高频终端、创作工具）是否真正丝滑的根本指标，不是跑分 Demo 里的峰值三角形吞吐，而是：

**一次局部业务状态变化所引发的全链路工作量，是否严格收敛于它在屏幕上的真实视觉与语义影响范围。**

传统框架普遍陷入两难：
1. **纯即时模式**（`Egui` / `CPUI`）：每帧甚至每次点击需要重跑多遍整窗 `ui()`，前端构建与布局开销随界面总节点数线性增长；
2. **重型混合/泛型模式**（`Xilem` / `Iced` / `GPUI`）：要么因 20 层嵌套泛型导致编译缓慢与 `.text` 代码段膨胀，要么因 `wgpu + naga + icu4x` 把空窗二进制推高到 20～50 MB，且 `RefCell` / `Entity` 租借极易在复杂回调中触发运行时重入 Panic。

## KPUI 的四大破局支柱

1. **Agent-First 单态化槽表（`SlotPagePool` + `SlotWriter`）**：
   砍掉一切讨好人类手写习惯的过程宏、隐式 `'a` 生命周期与每行 `Box<dyn Fn>` 闭包。每个组件作用域（`ScopeId`）独立拥有 `64 KiB` 页池中的一段 32 字节纯整型 `Slot` 切片，局部更新绝不引发跨子树偏移搬移。
2. **薄原生图形 HAL 与构建期 AOT 着色器**：
   参考 Flutter `Impeller`，在 `build.rs` 构建期将核心 HLSL 离线编译并剥离为 `< 60 KB` 的 `.cso` 字节码，直驱 `Direct3D 11 + DirectComposition`（搭配可选 `64×64` L1-Tile SIMD 纯 CPU 后端），彻底甩掉 `wgpu + naga` 十余 MB 体积负担。
3. **零内置字典的双轨字体排版**：
   桌面生产态直连操作系统 `DirectWrite`（0 KB 捆绑字典与字库），无头 CI 测试态切换 `PinnedPortable` 固定度量引擎，两者共享唯一不可变 `ParagraphMetrics` 契约。
4. **严格 SOLID 开闭扩展与因果几何自检**：
   内核封闭，通过八大公开扩展契约对外开放；内置 `KUI001–KUI015` 几何诊断器与 `@rev` 紧凑语义快照，让 AI Agent 无需截图即可毫秒级定位视觉裁切与布局缺陷。
