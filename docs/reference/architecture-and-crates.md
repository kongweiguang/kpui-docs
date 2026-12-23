<!-- @author kongweiguang -->
# 架构分层与模块清单

KPUI 工作区严格采用**无环单向分层拓扑**，共 **28 个独立包**（24 个库 Crate + 2 个独立 CLI 工具 + 2 个示例应用包）。

```mermaid
flowchart TD
    Facade["kpui (统一门面)"] --> Kit["kpui_kit / kpui_base"]
    Facade --> Families["kpui_dock / kpui_data / kpui_canvas (零内部 Feature)"]
    Kit --> Layout["kpui_layout"]
    Kit --> Style["kpui_style"]
    Kit --> Scene["kpui_scene"]
    Scene --> Render["kpui_render"]
    D3D["kpui_hal_d3d11"] --> Render
    CPU["kpui_renderer_cpu"] --> Render
    Win["kpui_platform_windows"] --> Plat["kpui_platform"]
    TxtWin["kpui_text_windows"] --> Txt["kpui_text"]
    TxtPort["kpui_text_portable"] --> Txt
    Layout --> Types["kpui_types"]
    Style --> Types
    Kernel["kpui_kernel"] --> Types
    Plat --> Types
    Txt --> Types
    Diag["kpui_diagnostics"] --> Types
    Ext["kpui_ext"] --> Types
```

## 1. 完整 28 包矩阵

| 层级 | 包名 | 职责 |
| --- | --- | --- |
| **Tier 0 基础原语** | `kpui_types` | `ScopeId`、`NodeId`、`NodeKey`、`RowKey`、`RouteId`、`StyleId`、`DirtyFlags`、`ScaleFactor` 等零依赖类型 |
| **Tier 1 核心契约** | `kpui_style` | 共享享元 `StyleTable`、`Palette`、`ColorVal`、`VariantSet` |
| | `kpui_kernel` | 32B `Slot`、`SlotWriter`、`StoreState`、`ComponentDriver`、`Route` 与相位机 |
| | `kpui_text` | `TextBackend`、`Arc<ParagraphLayout>` 与 `TextSession` IME 会话 |
| | `kpui_platform` | `PlatformHost`、`PlatformPopupHost` 与窗口/事件抽象 |
| | `kpui_diagnostics` | `KUI001–KUI025` 诊断码、源码定位与结构化报告 |
| | `kpui_ext` | `SpecChunk v1` 线格式、宿主 `validate_spec_chunk` 与 `PluginTransport` |
| **Tier 2 引擎与抽象** | `kpui_layout` | 五阶段约束布局、`LayoutAlgorithm`、`ScaleFactor` 共享边吸附与虚拟索引 |
| | `kpui_scene` | `FramePlan`、逻辑驻留图元、`RenderOp` 合成屏障与脏区合并 |
| | `kpui_render` | `RenderBackend`、`ResourceLease`、`CanvasPainter`、`RenderPass`、`ExternalSurface` |
| | `kpui_shader_build` | 构建期离线 HLSL -> `.cso` 着色器编译与剥离工具 |
| | `kpui_base` | 无样式交互底座（按钮/复选/焦点陷阱/和弦快捷键/弹窗栈/拖拽） |
| **Tier 3 后端与套件** | `kpui_platform_windows` | Win32 / DWM / DirectComposition / IMM32 / UIA 原生宿主 |
| | `kpui_hal_d3d11` | Direct3D 11 + AOT `.cso` GPU 渲染后端与 WARP 策略 |
| | `kpui_renderer_cpu` | 安全标量参考光栅器与 CPU 位图呈现后端 |
| | `kpui_text_windows` | DirectWrite 原生排版后端 |
| | `kpui_text_portable` | 无头确定性便携排版后端 |
| | `kpui_kit` | 桌面标准控件、输入组件、浮层外壳、`ThemeTokens` 与 VS Code 主题解析 |
| **Tier 4 按需组件族** | `kpui_dock` | 多窗格分屏、标签页与布局快照（零内部 Feature） |
| | `kpui_data` | 虚拟树、50 万行数据表格模型与选择状态（零内部 Feature） |
| | `kpui_canvas` | 保留式 2D 矢量画布、相机与拾取（零内部 Feature） |
| **Tier 5 门面与测试** | `kpui` | 统一导出与 `prelude` |
| | `kpui_inspect` | 回环鉴权实时检查协议 |
| | `kpui_test` | 无头确定性 `TestHost`、手动时钟与等价预言机 |
| **外部 CLI 工具** | `kpui_bench` | 策略门禁、PE/堆/延迟基准与 Markdown 代码编译核验 |
| | `kpui_mcp` | 独立的 MCP stdio 检查服务侧车 |
| **示例应用包** | `hello_counter` | 最小无头 + `--desktop` 桌面计数器 + `--inspect-serve` 示例 |
| | `stress_10k_240hz` | 10,000 节点压力与性能基准示例 |

## 2. `kpui` 门面 Feature 选配（12 项）

默认配置：`default = ["desktop", "gpu", "text-native", "kit"]`

| Feature | 作用 |
| --- | --- |
| `desktop` | 启用 Windows 原生窗口宿主（`kpui_platform_windows`） |
| `gpu` | 启用 Direct3D 11 AOT GPU 后端（`kpui_hal_d3d11`） |
| `cpu` | 启用内置 CPU 光栅器（`kpui_renderer_cpu`） |
| `text-native` | 启用 Windows `DirectWrite` 排版（`kpui_text_windows`） |
| `text-portable` | 启用跨平台确定性排版（`kpui_text_portable`） |
| `kit` | 启用标准桌面控件与主题（`kpui_kit`） |
| `dock` | 启用分屏停靠树家族（隐含 `kit`） |
| `data` | 启用虚拟树与数据表家族（隐含 `kit`） |
| `canvas` | 启用保留式 2D 矢量画布家族（隐含 `kit`） |
| `ext` | 启用 `SpecChunk v1` 插件协议与传输接口 |
| `diagnostics` | 启用完整几何与因果诊断扫描 |
| `inspect` | 启用回环鉴权实时检查端点（隐含 `diagnostics`） |

## 3. 版本与开源协议

- **`kpui` & `kpui-docs`**：`Apache-2.0`
- **Rust 版本**：MSRV `1.95` · Edition `2024`
- **兼容策略**：在 `1.0` 发布前遵循 `0.minor.patch` 语义化版本；公开跨层结构体保持私有字段 + `with_*` + Getter + `#[non_exhaustive]`，降低升级破坏面。

下一步：[版本与路线图](/reference/changelog/)。
