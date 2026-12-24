<!-- @author kongweiguang -->
# 渲染后端与性能基准

KPUI 在内核层只产出硬件无关的逻辑渲染计划 **`kpui_scene::FramePlan`**，底层可按需装配原生 GPU 或纯 CPU 后端，并内置 **256 KiB 9-slice 高斯阴影遮罩缓存**与双色垂直渐变通道。

```mermaid
flowchart LR
    Scene["kpui_scene::FramePlan (逻辑图元 + RenderOp 屏障)"] --> D3D["kpui_hal_d3d11 (Direct3D 11 + DComp, AOT .cso)"]
    Scene --> CPU["kpui_renderer_cpu (标量参考 + 64x64 SIMD L1-Tile)"]
    D3D --> Win["Windows 窗口 (FLIP_SEQUENTIAL + 无重定向位图)"]
    CPU --> DIB["DIB 位图呈现 / 无头 RgbaBuffer"]
```

## 1. 两个渲染后端如何选择？

| 特性 | `gpu`（`kpui_hal_d3d11`，默认） | `cpu`（`kpui_renderer_cpu`） |
| --- | --- | --- |
| **适用场景** | 桌面主力、高刷新率、复杂动画与阴影合成 | 无头测试、无显卡环境、超轻量纯工具 |
| **图形依赖** | 系统自带 `d3d11.dll` + 离线 `.cso` 着色器 | **零 GPU 驱动依赖** |
| **着色器体积** | 4 条核心管线共 9 个剥离 `.cso` ≈ **10.7 KB** | 纯 Rust 光栅 |
| **无独显 / 远程桌面** | 支持 D3D11 WARP 软件适配器与 `TilePolicy` 裁剪（已验证与 `kernel_scalar` 像素等价） | 原生 CPU 直接执行 |

在 `Cargo.toml` 中可自由选择只编入 `gpu`、只编入 `cpu`，或两者同时编入实现驱动丢失平滑降级。

## 2. 合成与驻留关键设计

- **`RenderOp` 显式合成屏障**：组透明度独立图层、嵌套圆角裁剪、自定义 `RenderPass` 和外部表面都会建立显式屏障，防止乱序合批破坏视觉叠加顺序；
- **逐页即时 `ResourceLease` 钉住**：帧准备期每解析一个字形，立刻校验图集页代际并以不可克隆的 `ResourceLease` 钉住该页，防止同一帧后续分配把前序页踢掉；
- **9-Slice 阴影缓存与双色渐变**：语义海拔阴影缓存上限 `256 KiB`，垂直渐变复用已有双色顶点通道，无需额外着色器分支；
- **零重定向位图**：Windows 主窗口启用 `WS_EX_NOREDIRECTIONBITMAP`，在 4K 屏幕上直接省去约 33 MB 的 DWM GDI 重定向显存。

## 3. 实测体积、堆与延迟基线

以下是工作区自带 `stress_10k_240hz` 10,000 节点压测夹具的实测与门禁数据（使用 `kpui_bench --gate` 核验）：

| 指标 | 最新表现 | 门禁上限 |
| --- | --- | --- |
| **静态剥离 PE 体积** | `260,096 B`（约 254 KB） | `<= 2,500,000 B`（2.5 MB） |
| **10k 节点结构与总峰值堆** | 紧凑 `NodeLocator` + 有界事务日志优化后 **1.40 MiB** 级（原基线 `2,270,727 B`） | `<= 3,145,728 B`（3.00 MiB） |
| **温态每帧堆分配** | `0` 次 / `0 B` | `0` |
| **帧延迟（预热 60 帧，采样 1,000 帧）** | `p50 = 0.1 us` · `p95 = 0.2 us` · `p99 = 0.2 us` · `p99.9 = 0.3 us` | `p95 <= 1,150 us` |
| **AOT 着色器总字节数** | `10,680 B`（9 个剥离 `.cso`） | `<= 60 KB` |

## 4. 使用 `kpui_bench` 跑门禁

```powershell
# 运行基准自检
cargo run -p kpui_bench -- --self-test

# 运行 10k 节点性能门禁并输出 JSON
cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json

# 运行全工作区源码策略检查（unsafe 白名单、文件行数、禁用依赖、注释规范）
cargo run -p kpui_bench -- --check-policy

# 校验文档站路由、Agent Skill 包与 Rust 代码示例编译
cargo run -p kpui_bench --features kpui/cpu,kpui/text-portable,kpui/kit,kpui/dock,kpui/data,kpui/canvas,kpui/ext,kpui/diagnostics,kpui/inspect -- --verify-markdown ../kpui-docs/docs
```

下一步：[架构分层与模块清单](/reference/architecture-and-crates/)。
