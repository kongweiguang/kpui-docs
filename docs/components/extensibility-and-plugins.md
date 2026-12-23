<!-- @author kongweiguang -->
# 自定义扩展与插件沙箱

KPUI 遵循严格的开闭原则：**内核保持封闭和极简，一切扩展通过八大开放扩展家族接入**，无需 fork 或修改框架源码。

## 1. 八大开放扩展家族一览

| 扩展接口 | 所在 Crate | 用途 |
| --- | --- | --- |
| `LayoutAlgorithm` | `kpui_layout` | 自定义二维网格、瀑布流、标尺等布局算法（配 `RowSource`） |
| `ComponentDriver` | `kpui_kernel` | 封装有局部状态、属性变更与卸载钩子的可复用组件 |
| `CanvasPainter` | `kpui_render` | 在指定矩形边界内执行自定义矢量绘制 |
| `RenderPass` | `kpui_render` | 接入构建期离线编译的 AOT `.cso` 自定义着色器 Pass |
| `ExternalSurface` | `kpui_render` | 通过线性租约 `SurfaceLease` 嵌入视频、Web 或外部 GPU 纹理 |
| `TextBackend` | `kpui_text` | 替换排版与光栅后端（内置 `DirectWrite` 与 `PinnedPortable`） |
| `PlatformHost` / `PlatformPopupHost` | `kpui_platform` | 适配新操作系统窗口与原生弹窗定位 |
| `PluginTransport` | `kpui_ext` | 接入隔离的 IPC 子进程或 Wasm 插件通信通道 |

所有扩展接口都遵循清晰的 `Send + Sync + 'static` 约束（UI 本地 `ComponentDriver` 为 `'static`）以及强类型错误返回（`CanvasError`、`SurfaceError`、`RenderError`、`TextError`）。

## 2. 自定义着色器与外部表面

当你需要在桌面应用里嵌入高性能波形、阴影特效或视频画面时：

- **`CanvasPainter`**：实现 `paint(&self, ctx: &mut CanvasCtx)` 与 `paint_bounds(&self) -> Rect<Px>`，由场景调度器自动纳入脏区与裁剪管理；
- **`RenderPass`**：通过 `kpui_shader_build` 在构建期把 HLSL 离线编译并剥离成极小 `.cso` 字节码（零运行期着色器编译器依赖），并实现 `on_device_lost` 支持显卡驱动重置后无感恢复；
- **`ExternalSurface`**：通过不可克隆的 `SurfaceLease` 与 `content_version()` 修订号管理外部纹理生命周期，杜绝悬空 GPU 句柄或提前回收闪烁。

## 3. 安全插件沙箱：`SpecChunk v1` + `PluginTransport`

KPUI **刻意不采用**不稳定的进程内 `.dll` / `.so` 插件直连方式，也不为了跑插件而内置上百 MB 的 WebView。

```mermaid
flowchart LR
    Plugin["插件（独立子进程 / Wasm 沙箱）"] -->|"PluginTransport (bytes)"| Gate["宿主独占 validate_spec_chunk"]
    Gate -->|十道闸门校验通过| Host["ValidatedSpecChunk -> 渲染并保留上一帧快照"]
    Gate -->|畸形帧 / 越权 / 超时| Reject["拒收并记录 KUI024，主程序零受损"]
```

### 协议结构（跨语言小端序）

一帧完整的 `SpecChunk v1` 全量快照帧由固定二进制结构组成：

- **40 B `SpecChunkHeader`**：魔数、版本号、强制标志 `SPEC_FLAG_FULL_SNAPSHOT (0x0001)`、节点数、动作数、字符串池字节数；
- **`N × 32 B SpecNodeRecordV1`**：节点树记录（上限 4,096 节点、最大树深 16）；
- **`A × 16 B SpecActionRecordV1`**：动作绑定记录；
- **UTF-8 字符串池**：严格验证完整帧长等于 `40 + N * 32 + A * 16 + string_bytes`。

### 不可绕过的宿主校验

- 外部开发者只需实现 **`PluginTransport`** 字节收发；
- **每一帧都必须经过宿主独占的 `validate_spec_chunk` 校验**（长度、标志位、无环树形检查、深度与节点上限、`CapabilityPolicy` 权限检查），校验通过后才会颁发 `ValidatedSpecChunk`；
- 插件崩溃、输出畸形帧或心跳超时时，宿主继续保留上一帧合法画面并允许安全重启，主应用和用户未保存的数据不受影响。

下一步：[无头测试与诊断码](/reference/testing-and-diagnostics/)。
