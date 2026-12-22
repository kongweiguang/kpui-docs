<!-- @author kongweiguang -->
# 模块矩阵、Feature 与体积预算

## Workspace 模块分层矩阵

| 分层 | Crate 名称 | 核心职责与依赖红线 |
| --- | --- | --- |
| **原语层** | `kpui_types` | 零外部依赖：四重 64 位句柄、几何像素坐标、预乘色彩、`StateMask` |
| **引擎内核** | `kpui_kernel`, `kpui_layout`, `kpui_text`, `kpui_scene` | `SlotPagePool`、`PhaseGuard`、五阶段布局、61KB 虚拟索引、排版契约、`BoundsTree` 与脏区合并 |
| **平台与渲染契约** | `kpui_platform`, `kpui_render`, `kpui_shader_build` | 步进交换链尺寸、`GpuResourceLedger` 显存账本、AOT 着色器离线构建器 |
| **原生后端实现** | `kpui_platform_windows`, `kpui_hal_d3d11`, `kpui_text_windows`, `kpui_renderer_cpu`, `kpui_text_portable` | Win32 + DirectComposition、D3D11 AOT + WARP 特化、DirectWrite、`64×64` L1-Tile SIMD 软件光栅 |
| **行为与视觉套件** | `kpui_base`, `kpui_kit` | 无样式焦点/浮层/快捷键行为底座、享元 `StyleTable` 与 `ThemeTokens` |
| **无 Feature 组件族** | `kpui_dock`, `kpui_data`, `kpui_canvas` | 独立可选子包（内部零 Cargo Feature，不勾选则 0 编译耗时、0 链接字节） |
| **插件与 Agent 工具** | `kpui_ext`, `kpui_diagnostics`, `kpui_inspect`, `kpui_test`, `kpui_bench`, `kpui_mcp` | `SpecChunk v1` 校验器、`KUI001-015` 诊断、无头测试宿主与外部独立 MCP 侧车 |

## 硬性资源与性能预算门禁

- **Windows GPU 基础发行包（Stripped）**：`<= 2.5 MB`（`opt-level = "s"`, `lto = "fat"`, `codegen-units = 1`, `panic = "abort"`, `strip = "symbols"`）
- **10,000 挂载节点常驻框架堆内存**：`<= 3.0 MB`
- **静止窗口空闲唤醒**：`0 FPS / 0 定时器轮询`
- **240Hz 温态局部交互主线程耗时**：`p95 <= 1.15 ms`
