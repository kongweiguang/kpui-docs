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

## 4. 常见问题（FAQ） {#faq}

### 4.1 KPUI 是纯 CPU（CPUI）还是纯 GPU（GPUI）？和其他 Rust UI 框架有什么区别？

KPUI 既不是纯 CPU 的 `CPUI`，也不是纯 GPU 的 `GPUI`，而是**独立从零设计的“GPU 主力 + 内置 CPU 双渲染后端”架构**（并非基于二者分支修改）。上层内核、布局与场景树只产出与硬件无关的逻辑绘制计划 `FramePlan`，底层可切换两种实现同一 `RenderBackend` 契约的后端（详见 [驻留场景、D3D11 AOT 与 SIMD CPU](/core/scene-and-rendering)）：

- **GPU 后端（`kpui_hal_d3d11`，桌面默认主力）**：直连 Windows 原生 `Direct3D 11 + DirectComposition`，着色器在构建期离线编译为极小 `.cso` 字节码，主打高刷新率与丝滑缩放；无硬件显卡时可配合 D3D11 **WARP** 软件适配器加速路径（规划于 M5 `WP-28`）。
- **内置 CPU 后端（`kpui_renderer_cpu`）**：包含 100% Safe Rust 的标量参考光栅器 `kernel_scalar.rs`（全引擎像素正确性的唯一基准 Oracle），以及规划在 M5 `WP-29b` 落地的 `64×64` L1-Tile SIMD 光栅器 `kernel_simd.rs`（`AVX2 / NEON`）和 Win32 DIB 呈现桥 `dib_surface.rs`，用于无显卡环境与无头 CI 测试。

| 维度 | `GPUI` | `CPUI` | `Egui` | `Iced / Xilem` | **KPUI** |
| --- | --- | --- | --- | --- | --- |
| **渲染方式** | 纯 GPU（D3D11 / Metal / Vulkan） | 纯 CPU | 以 GPU 为主（通常 `wgpu`） | GPU（`wgpu` / tiny-skia） | **原生 D3D11 GPU + 64×64 SIMD CPU 双后端** |
| **更新模式** | 保留式 + 实体/视图树 | 即时模式 | 即时模式（全树遍历） | Elm / 声明式泛型树 | **局部增量保留架构**（改哪块算哪块） |
| **体积与依赖** | 较重 | 较轻（~3 MB） | 中等（带 `wgpu` 较大） | 较重（`wgpu` + 泛型膨胀） | **极致精简**：核心零 `wgpu`/`naga`/`winit`/`tokio`/`serde`/`icu_*`，目标 `<= 2.5 MB` |
| **编码心智** | 较多上下文与闭包捕获 | 直观，但大树易重算 | 简单直观，复杂排版弱 | 嵌套泛型深、编译慢 | **单态化发射 + 相位机**：零 `'a` 传染、零深泛型、零 `RefCell` 重入崩溃 |
| **AI Agent 验证** | 一般 | 一般 | 一般 | 较难（类型体操） | **Agent-First 原生设计**：无头确定性测试、`KUI001–KUI025` 因果诊断、`kpui_mcp` |

### 4.2 文档里写的 “Win32” 是什么意思？Windows 支持 x86 还是 ARM？支持 64 位还是 32 位？

- **“Win32” 不是指 32 位 Windows**：它是微软沿用多年的 **Windows 原生 C API 总称**（无论是 32 位还是 64 位 Windows 都叫 Win32 API）。KPUI 通过 `windows-sys` 直接调用 Win32 / DWM / DirectComposition / IMM32 / UIA，而不依赖 `winit`，以此根治拖拽缩放黑边、模态重入崩溃、中文输入法候选框错位与跨窗弹窗抢焦点问题。
- **位数：仅面向 64 位（不支持传统 32 位 `i686`）**：窗口绑定数据 `GWLP_USERDATA` 直接保存完整的 64 位整数 `WindowId(u64)`，发行与体积验收同样锚定 64 位 Windows（`x64`）。
- **CPU 架构：主攻 64 位 `x86_64`，底层原生兼容 64 位 `ARM64`（`aarch64`）**：当前开发与实机验收第一目标为 Windows `x64`；同时 Win32 与 Direct3D 11 在 Windows `ARM64` 上本身为原生支持，`kernel_simd.rs` 规划并列支持 `x86_64 AVX2` 与 `aarch64 NEON`，插件小端序线格式也按 `x86_64 / ARM64` 兼容设计。

### 4.3 后续实现 macOS 和 Linux 的难度大吗？在 Windows 上能开发吗？有计划吗？

- **已有明确计划（M6 `WP-32`）**：在完成 Windows 上的框架与文档总验收（M5）及 `kode` 工作台（M4）后，规划新增 5 个隔离的平台后端包——macOS（`kpui_platform_macos` AppKit + `kpui_hal_metal` `CAMetalLayer` + `kpui_text_macos` CoreText）与 Linux（`kpui_platform_linux` Wayland `xdg-shell` + `kpui_hal_vulkan` Vulkan-lite）。
- **接入难度可控**：内核、样式、布局、虚拟化、场景、组件族与 `kode` 业务代码 100% 平台无关；跨平台差异（如 Wayland 无全局屏幕坐标导致的 `PopupPlacementMode::CompositorPositioner`）已提前写入 `kpui_platform`。配合零 GPU 依赖的 `kpui_renderer_cpu` 与 `kpui_text_portable`，可先用 CPU 后端跑通窗口再接入 Metal / Vulkan 加速。主要工作量集中在各系统原生细节（IME、缩放同步、Wayland 合成器行为差异）。
- **在 Windows 上的开发策略**：
  - **Linux**：可直接在 Windows 11 本机通过 **WSL2 + WSLg**（内置原生 Wayland 合成器）完成编译、真实弹窗调试与测试，并接入 GitHub Actions Linux CI。
  - **macOS**：Apple SDK（AppKit / Metal / CoreText）仅存在于 macOS / Xcode 环境，Windows 只能编写源码；编译与自动化测试可借助 GitHub Actions `macos-latest`，最终窗口拖动、Retina DPI 与中文 IME 手感需在实体 Mac 或云 Mac 上完成验证。

### 4.4 KPUI 如何控制内存占用？和 CPUI 相比怎么样？

KPUI 将内存与体积拆分为 9 本正交账目进行门禁管理（完整明细见 [体积预算、堆账本与压测门禁](/reference/binary-size-and-perf)）：

- **M2 已实测基线（`WP-15`）**：10,000 节点压测程序 `stress_10k_240hz.exe` 峰值堆 **`2,270,727 B`**（门限 `3,145,728 B` = `3.00 MiB`），预热后温态 `alloc_count = 0`，剥离后 PE 体积 **`260,096 B`**。
- **M3–M5 目标验收预算（与 CPUI 空窗 ~28 MB 同级或更低）**：10,000 节点框架总堆 `<= 3.00 MiB`；百万行动态 B+Tree `VirtualIndex` 初始约 `61–68 KiB`、最坏控制器总堆 `<= 528 KiB`；`kode` 完整编辑器（带 GPU）目标空窗私有内存 `< 30 MB`、10 万行代码 `< 50 MB`、1 GB 文件 `mmap` 私有增量 `< 8 MB`；纯 CPU 模式（不链接 `d3d11.dll`）目标体积 `< 1.0 MB` 且省掉 GPU 驱动常驻上下文开销。
- **核心压降手段**：① 32B 纯整型 `Slot` 与零行级 `Box<dyn Fn>` 闭包；② `kpui_style::StyleTable` 享元去重；③ 块属 `ScopePayloadBank` + 双账本有界文本缓存，杜绝高频字符串驻留泄漏；④ GPU 主窗口启用 `WS_EX_NOREDIRECTIONBITMAP`，在 4K 屏省下约 33 MB 的 DWM GDI 重定向位图；⑤ 可选纯 CPU 模式，在轻量工具场景彻底避免显卡驱动栈内存。

### 4.5 应用如何选择 GPU 还是 CPU 渲染？打包时定还是运行时选？

**两者都支持**。由于 `kpui_hal_d3d11` 与 `kpui_renderer_cpu` 是两个独立可选的 Cargo Feature 且共享同一 `RenderBackend` 接口（详见 [模块矩阵、Feature 与版本演进](/reference/crates-and-features)），应用可按三种方式装配：

1. **打包时仅选 GPU（默认）**：`default = ["desktop", "gpu", "text-native", "kit"]`，目标体积 `<= 2.5 MB`，无硬件显卡时可走 D3D11 WARP 软件适配器。
2. **打包时仅选纯 CPU（极致轻量）**：关掉默认 Feature 后仅开启 `cpu`，完全不链接 `d3d11.dll`，目标体积 `< 1.0 MB`：
   ```toml
   [dependencies]
   kpui = { git = "https://github.com/kongweiguang/kpui.git", default-features = false, features = ["desktop", "cpu", "text-native", "kit"] }
   ```
3. **打包时双后端均编入（`gpu` + `cpu`）**：可在应用启动参数或设置界面让用户自由切换；且按平台设计规范，当显卡驱动重置（`DXGI_ERROR_DEVICE_REMOVED`）多次非阻塞恢复失败时，可平滑降级至 WARP 或 CPU DIB 呈现（M5 目标能力）。

### 4.6 Kode 工作台如何设计？插件能力准备怎么做？

- **`kode` 编辑器工作台（独立仓 `code/kode`，`GPL-3.0-or-later`，M4 启动）**：100% 通过 `kpui` 公开扩展族接入，不修改框架内核，共 7 个包——`kode_buffer`（64 位 `ByteOffset(u64)`、`32 MiB` 内存 PieceTable / 分段只读 `mmap` 双模切换、`FlushFileBuffers + ReplaceFileW` 原子保存与崩溃恢复）、`kode_editor`（按键帧 `0.1 ms` 乐观高亮平移 + 后台有状态增量多行词法着色）、`kode_core`（可取消有界流式搜索）、`kode_terminal`（独立 ConPTY 工作线程 + 16B `TermCell` 不可变快照）、`kode_git`（双修订号校验 Hunk 的并排 Diff）、`kode_preview`（零 WebView 的 Markdown、RFC-4180 多行 CSV 与防解压炸弹图片预览）以及 `apps/kode`（基于 `kpui_dock` 的 `DockTree` 活体 `ScopeId` 跨分屏无损迁移）。产品目标预算为冷启动 `< 100 ms`、空窗私有内存 `< 30 MB`、Stripped `kode.exe <= 3.5 MB`。
- **插件沙箱体系（协议已在 `kpui_ext` 冻结，完整宿主排在 M6 `WP-31`）**：刻意不做不稳定的进程内 `.dll/.so` 加载，也不内置 WebView；通过开放的 `PluginTransport` 接入隔离的 IPC 子进程（Windows Job Object + 受限令牌 / AppContainer）或 Wasm 沙箱（线性内存上限 + Fuel 指令计费），交换跨语言小端序 `SpecChunk v1` 全量快照帧（`40B` 帧头 + `N×32B` 节点 + `A×16B` 动作 + UTF-8 池，上限 `4,096` 节点，宿主校验耗时目标 `< 35 us`）。每一帧必须经过宿主不可绕过的 `validate_spec_chunk` 十道闸门与 `CapabilityPolicy` 授权；插件崩溃、畸形帧或心跳超时（`> 3 s`）时，宿主保留上一帧合法画面并提示一键安全重启，主程序与未保存文档 0 受损。详见 [SpecChunk v1 插件沙箱与宿主校验](/extensions/plugin-sandbox)。

下一步建议直接阅读 [快速开始](/guide/quickstart) 与 [心智模型：身份对账与相位机](/guide/mental-model)。
