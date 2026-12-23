<!-- @author kongweiguang -->
# 模块矩阵、Feature 选配与工作区拓扑

`kpui` 工作区严格由 **28 个独立包（Packages）** 组成：**24 个职责单一的库 Crate**（含 Tier-1 共享样式层 `kpui_style`）、**2 个独立 CLI 工具**（`kpui_bench` 与 `kpui_mcp`），以及 **2 个工作区示例包**（`hello_counter` 与 `stress_10k_240hz`）。

::: info 实现状态说明
- **M1 + M2 已实现**并锚定兼容提交 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`；WP-15 已增加第二个示例包并验证 PE、堆、稳态零分配和延迟门禁。
- `WP-07b` 三预言机、M3（IME、B+Tree 虚拟化、组件族）与 M5（SIMD CPU、WARP、检查工具）仍按路线图规划。
- `kode` 应用业务仍位于独立仓库，按 M4 在框架总验收后启动。
:::

## 1. 无环分层依赖图（与 `Cargo.toml` 1:1 严格一致）

箭头方向代表“消费方 → 被依赖方”（`FramePlan` 位于 `kpui_scene`，由 `kpui_render` 单向消费，彻底杜绝反向依赖环）：

```mermaid
flowchart TD
    T["kpui_types (Tier-0: 零外部依赖原语)"]
    SB["kpui_shader_build (Tier-0 Build-Only)"]

    S["kpui_style (Tier-1: StyleTable / Palette)"] --> T
    K["kpui_kernel (Slot / StoreState / PhaseGuard)"] --> T
    X["kpui_text (ParagraphLayout / TextSession)"] --> T
    P["kpui_platform (PlatformHost / WindowConfig)"] --> T
    D["kpui_diagnostics (KUI001-KUI025 / @rev)"] --> T
    E["kpui_ext (SpecChunk v1 / PluginTransport)"] --> T

    L["kpui_layout (5-Pass / VirtualIndex)"] --> K
    L --> S
    L --> X
    WIN["kpui_platform_windows"] --> P
    TW["kpui_text_windows"] --> X
    TP["kpui_text_portable"] --> X

    C["kpui_scene (SceneStore / FramePlan / RenderOp)"] --> K
    C --> L
    C --> S
    C --> X
    B["kpui_base (Headless Focus / 32+32 KeyContextFlags)"] --> K
    B --> P

    R["kpui_render (RenderBackend / Non-Clone ResourceLease)"] --> C
    R --> X
    KIT["kpui_kit (ThemeTokens / JSONC / Controls)"] --> B
    KIT --> S
    KIT --> L
    KIT --> X

    GPU["kpui_hal_d3d11"] --> R
    GPU --> WIN
    GPU -.build-dep.-> SB
    CPU["kpui_renderer_cpu (WP-29a Scalar / WP-29b SIMD)"] --> R
    FAM["kpui_dock / kpui_data"] --> KIT
    CAN["kpui_canvas"] --> KIT
    CAN --> R
    INSP["kpui_inspect (Optional)"] --> K
    INSP --> D

    FAC["kpui (公开门面与运行时组装)"] --> K
    FAC --> S
    FAC --> L
    FAC --> C
    FAC --> R
    FAC --> P
    FAC --> B
    FAC --> KIT
    FAC --> FAM
    FAC --> CAN
    FAC -.optional.-> INSP
    FAC -.optional.-> E

    TST["kpui_test (无头 TestHost / 3 Oracles)"] --> FAC
    TST --> D
    TST --> TP
    TST --> CPU
```

## 2. 全工作区 28 个包权威清单（24 库 + 2 工具 + 2 示例）

### A. 24 个核心与扩展库 Crate（`crates/`）

| # | Crate 名称 | 架构层级 | 核心职责与唯一事实源边界 |
| --- | --- | --- | --- |
| 1 | `kpui` | 门面层 | 统一公开 API 门面、`prelude` 导出、Feature 开关与运行时后端组装 |
| 2 | `kpui_types` | Tier-0 原语 | 零第三方依赖：四重 64 位句柄（`RowKey(NonZeroU64)`）、`DirtyFlags`、`GlyphCacheId`、几何与 `ScaleFactor::snap_partition_edges`、预乘色彩、`StateMask` |
| 3 | `kpui_style` | Tier-1 样式 | 零第三方依赖：`LayoutStyle`、`PaintStyle`、`ColorVal`、`Palette`、`StyleTable` 有限值哈希驻留与失效分级 |
| 4 | `kpui_kernel` | Tier-1 内核 | 32B `Slot`、`SlotPagePool`、`ScopePayloadBank`、`ReconcileKey`、`StoreState` 检查点回滚、`PhaseGuard`、`RouteId`、七钩子 `ComponentDriver` |
| 5 | `kpui_text` | Tier-1 排版契约 | `TextBackend`（`supports_background_shaping`）、`ParagraphLayout::build_checked`（`Q6` `1/64 px` 光栅键）、六级双账本缓存与 `TextSession` IME |
| 6 | `kpui_platform` | Tier-1 平台契约 | `PlatformHost`、`PlatformPopupHost`、`WindowConfig`、`SurfaceExtent` 256px 步进滞回与 0 空闲唤醒契约 |
| 7 | `kpui_diagnostics` | Tier-1 诊断 | `KUI001–KUI025` 结构化因果诊断（含冻结默认严重度与 `causes` 链）、`@rev` 紧凑语义快照与零 `serde` JSON 输出器 |
| 8 | `kpui_ext` | Tier-1 插件沙箱 | `40B SpecChunkHeader + 32B SpecNodeRecordV1 + 16B SpecActionRecordV1` 小端解码、宿主独占 `validate_spec_chunk`、`CapabilityPolicy` 与 `PluginTransport` |
| 9 | `kpui_layout` | Tier-2 布局 | 分段线性断点注水求解、16B `LayoutMemo` 防火墙、`LayoutAlgorithm`、内联目录动态 B+Tree `VirtualIndex`（`64,544 B` 初始百万行树） |
| 10 | `kpui_scene` | Tier-2 驻留场景 | **唯一持有 `FramePlan`**、逻辑 `RetainedGlyph`、`RenderOp` 合成屏障与组透明度隔离层、`BoundsTree`、`i128` 无重叠脏区合并、三阶滚动规划 |
| 11 | `kpui_render` | Tier-2 渲染契约 | 单向消费 `kpui_scene::FramePlan`：`RenderBackend`、`GpuResourceLedger`、禁止 `Clone` 的线性 `ResourceLease`（逐页即时钉住）及 `CanvasPainter`/`RenderPass`/`ExternalSurface` |
| 12 | `kpui_shader_build` | Tier-0/2 构建期工具 | `build.rs` 离线 HLSL 编译（`D3DCompile(O3)` + `D3DStripShader`）与预编译 `.cso` 字节码清单校验器 |
| 13 | `kpui_base` | Tier-3 行为底座 | 零视觉偏见语义控件、指针捕获、多层浮层退栈与焦点归还、`32+32` 位 `KeyContextFlags` 与 `ChordKeymap` |
| 14 | `kpui_platform_windows` | Tier-2/3 原生宿主 | Win32 + DirectComposition `WS_EX_NOREDIRECTIONBITMAP`、Snap Layouts、IMM32/TSF 输入法、跨窗非激活气泡与 UIA 桥接 |
| 15 | `kpui_hal_d3d11` | Tier-5 GPU 后端 | 原生 Direct3D 11 后端、4 条 AOT 管线、`FLIP_SEQUENTIAL` + 每表面 `DamageHistoryRing`、WARP 保守 `OpaqueCore` 剔除与 `+350 ms` 非阻塞设备自愈 |
| 16 | `kpui_renderer_cpu` | Tier-5 CPU 后端 | `WP-29a` 100% Safe Rust `kernel_scalar` 标量参考光栅器（先于 `WP-07b` 交付）+ `WP-29b` `64×64`（`16 KiB` L1）AVX2/NEON `kernel_simd` |
| 17 | `kpui_text_windows` | Tier-2/3 原生排版 | 基于系统常驻 `DirectWrite` 的并发共享塑形、系统字体回退与线性 `R8_UNORM` 灰度/ClearType 光栅（`0 KB` 内置字典） |
| 18 | `kpui_text_portable` | Tier-2/3 便携排版 | 基于 `HarfRust` + `Skrifa` + 固定字体清单的跨平台比特级确定性排版与软件轮廓光栅器 |
| 19 | `kpui_kit` | Tier-4 主题套件 | `#[non_exhaustive] ThemeTokens`、零 `serde` VS Code JSONC 主题子集解析器与标准桌面视觉控件集 |
| 20 | `kpui_dock` | Tier-5 组件族 | **零内部 Feature**：多面板分屏/标签树 `DockTree`、持久 `PanelDescriptor` 与存活 `ScopeId` 无损跨屏迁移 |
| 21 | `kpui_data` | Tier-5 组件族 | **零内部 Feature**：百万行虚拟扁平树 `FlatTreeEntry`、大数据表格投影与稳定排序模型 |
| 22 | `kpui_canvas` | Tier-5 组件族 | **零内部 Feature**：保留矢量路径 `RetainedPathId`、无限画布相机矩阵与空间拾取 |
| 23 | `kpui_inspect` | Tier-5 联调桥 | 仅在 `feature = "inspect"` 开启时编译的受鉴权本地回环调试管道（生产包 0 字节） |
| 24 | `kpui_test` | Tier-7 测试宿主 | 无头确定性 `TestHost`、手动逻辑时钟、`Budget` 性能断言与三大独立 `KUI015` 等价预言机（`WP-07b`） |

### B. 2 个独立 CLI 工具（`tools/`）与 2 个示例包（`examples/`）

| # | 包路径与名称 | 产物类型 | 核心用途 |
| --- | --- | --- | --- |
| 25 | `tools/kpui_bench` (`kpui_bench`) | 外部独立二进制 | ABI 自检、代码规范审计（`--check-policy`）、文档与 `rustdoc --test` 核验（`--verify-markdown`）、PE 体积与 240Hz 门禁 |
| 26 | `tools/kpui_mcp` (`kpui_mcp`) | 外部独立二进制 | 面向 AI Agent 的 7 工具 MCP stdio 侧车服务端（连接开启 `inspect` 的本地调试会话） |
| 27 | `examples/hello_counter` (`hello_counter`) | 工作区示例包 | M1 + M2 无头冒烟与可选 `--desktop` 计数器，通过 **`cargo run -p hello_counter`** 运行 |
| 28 | `examples/stress_10k_240hz` (`stress_10k_240hz`) | 工作区示例包 | WP-15 的 10k 节点运行时压力夹具，通过 **`cargo run -p stress_10k_240hz`** 运行 |

## 3. `kpui` 门面 12 项 Cargo Feature 选配矩阵

`default = ["desktop", "gpu", "text-native", "kit"]` 对应标准 Windows 高刷桌面应用；所有可选能力均可按需裁剪：

| Feature 名称 | 默认开启 | 激活的子包与职责 | 未开启时的编译与体积开销 |
| --- | --- | --- | --- |
| `desktop` | 是 | `kpui_platform_windows` 原生桌面窗口与 DirectComposition 宿主 | `0 B`（纯无头测试可关闭） |
| `gpu` | 是 | `kpui_hal_d3d11` Direct3D 11 AOT 硬件加速与 WARP 回退后端 | `0 B`（纯 CPU 工具可关闭） |
| `cpu` | 否 | `kpui_renderer_cpu` 64×64 L1-Tile 标量/SIMD 纯软件渲染器 | `0 B` |
| `text-native` | 是 | `kpui_text_windows` 操作系统原生 `DirectWrite` 排版引擎 | `0 B` |
| `text-portable` | 否 | `kpui_text_portable` 跨平台确定性 `HarfRust + Skrifa` 排版引擎 | `0 B`（绝不进入默认生产包） |
| `kit` | 是 | `kpui_kit` 主题令牌、JSONC 换肤与标准桌面视觉控件 | `0 B`（仍可直接使用 `kpui_style` + `kpui_base`） |
| `dock` | 否 | `kpui_dock` 分屏与多标签停靠组件族（自动启用 `kit`） | `0 B` |
| `data` | 否 | `kpui_data` 虚拟树与大数据表格组件族（自动启用 `kit`） | `0 B` |
| `canvas` | 否 | `kpui_canvas` 保留 2D 矢量画布组件族（自动启用 `kit`） | `0 B` |
| `ext` | 否 | `kpui_ext` `SpecChunk` v1 动态插件协议与 `PluginTransport` | `0 B` |
| `diagnostics` | 否 | 启用完整离线因果几何分析器与 `@rev` 扩展报告（基础 `DiagCode` / `Diagnostic` 默认可用） | 生产运行态仅保留极薄结构化错误码 |
| `inspect` | 否 | `kpui_inspect` 本地回环实时调试端点（配合 `kpui_mcp` 使用） | **生产发行包严格 `0 B`** |

### 典型构建组合命令

```powershell
# 1. 标准 Windows 原生 GPU 桌面生产配置
cargo check -p kpui --no-default-features --features desktop,gpu,text-native,kit

# 2. 脱离显卡的极致轻量纯 CPU 桌面小工具
cargo check -p kpui --no-default-features --features desktop,cpu,text-native

# 3. 跨平台 Linux / Windows 容器确定性无头测试配置
cargo check -p kpui --no-default-features --features cpu,text-portable,diagnostics
```
