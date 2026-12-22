<!-- @author kongweiguang -->
# 保留矢量画布、AOT 着色器与外部图层接入

当标准圆角矩形（`AnalyticQuad`）、文本（`MonoGlyph`）与精灵图（`ColorSprite`）不足以表达复杂可视化需求——例如 Git 提交分支拓扑、百万点波形图、自定义 GPU 频谱着色器或硬件解码视频流时，无需修改 `kpui_scene` 或引入笨重的 `wgpu/naga`。KPUI 在 `kpui_render` 与 `kpui_shader_build` 中提供了**三级渐进式自定义图形扩展阶梯**，并通过 `kpui_scene::FramePlan` 显式 `RenderOp` 合成屏障与**禁止 `Clone` 的线性 `ResourceLease` 显存租约**保障绝对的渲染正确性。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：`kpui_scene::FramePlan`、`GpuResourceLedger`、禁止 `Clone` 的线性 `ResourceLease`、`ShaderTarget`、`RetainedPathId` 及 `CanvasPainter`（`CanvasError`）/ `RenderPass` / `ExternalSurface`（`SurfaceError`）冻结扩展契约。
- **`M2–M3 / M5` 引擎实施目标**：完整操作型 `CanvasCtx` / `PassEncoder` / `ImportCtx` 编码管线、逐页即时图集钉住、`ResourceLease` 帧栅栏退役与 CPU 标量回退通道。
:::

## 1. 三级自定义图形扩展阶梯

| 扩展级别 | 开放契约（`kpui_render`） | 核心适用场景 | 性能与体积特征 |
| --- | --- | --- | --- |
| **Level 1 · 保留矢量路径** | `CanvasPainter`（`paint -> Result<(), CanvasError>`，配合 `kpui_canvas`） | 流程图、节点连线、K 线图、火焰图 | 几何路径驻留在内容坐标系；平移/缩放仅改 `TransformTable` 视口矩阵，重负载下按需升降级 `512×512` 瓦片 |
| **Level 2 · AOT 自定义管线** | `RenderPass` + `kpui_shader_build` | 复杂网格、科学计算可视化、自定义特效 | `build.rs` 构建期离线编译剥离 HLSL `.cso`（单管线 `2～6 KB`），运行时 **0 字符串编译、0 `naga` 依赖** |
| **Level 3 · 外部共享表面** | `ExternalSurface`（`acquire -> Result<SurfaceLease, SurfaceError>`） | 硬件解码视频帧、DXGI 共享纹理、原生子视图合成 | 基于 `SurfaceLease` 零拷贝导入 D3D11/DXGI 共享纹理，按 `content_version() -> Revision` 增量触发合成脏区 |

### Level 1：`CanvasPainter` 保留矢量绘制

与传统即时 Canvas 每帧在 CPU 上重新细分（Tessellate）上万条贝塞尔曲线不同，`CanvasPainter: Debug + Send + Sync + 'static` 将路径以 `RetainedPathId` 驻留在场景存储中：

- `paint(&self, cx: &mut CanvasCtx<'_>) -> Result<(), CanvasError>` 仅当数据版本号变化时重新提交变更路径段；
- 画布漫游与无级缩放直接更新相机仿射变换；
- `paint_bounds(&self) -> Rect<Px>` 精确声明包含笔触线宽与端点外扩的物理覆盖框，确保局部脏区绝不漏裁边缘。

### Level 2：`RenderPass` 与 `kpui_shader_build` 构建期 AOT 管线

为了守住 Windows GPU 发行包 `<= 2.5 MB` 红线，KPUI 严禁在运行时链接着色器编译器：

1. **离线编译与剥离**：下游扩展包在 `build.rs` 中调用 `kpui_shader_build`，面向 `ShaderTarget::DxbcSm50` 调用系统 `d3dcompiler_47.dll`（开启 `O3` 优化并 `D3DStripShader` 剥离反射与调试符号），生成带校验清单的紧凑 `.cso` 字节码通过 `include_bytes!` 嵌入。非 Windows CI 主机可直接校验预编译字节码摘要清单。
2. **显式资源需求与无头回退**：`PassRequirements` 声明目标格式、是否读取背景（Backdrop）、外扩脏区像素以及面向 `TestHost` / 纯 CPU 构建的确定性回退策略。
3. **设备丢失自愈钩子**：当显卡驱动重置（`DXGI_ERROR_DEVICE_REMOVED`）时，引擎自动回调 `RenderPass::on_device_lost(&mut self)`，引导扩展释放旧代际缓冲并在新设备代际透明重建。

### Level 3：`ExternalSurface` 零拷贝共享纹理合成

通过 `ExternalSurface::acquire(&mut self, cx: &mut ImportCtx<'_>) -> Result<SurfaceLease, SurfaceError>`，视频解码器或跨进程渲染器可将 DXGI 共享句柄零拷贝挂载为 UI 树中的一个普通布局节点，自然参与父容器圆角裁剪与 Z 轴遮挡。

## 2. `kpui_scene::FramePlan` 与 `RenderOp` 显式合成屏障

`kpui_scene::SceneStore::plan` 输出逻辑帧绘制计划 **`FramePlan`**（位于 `kpui_scene`，保持 `kpui_render --> kpui_scene` 单向无环依赖），其中包含显式的 `RenderOp` 流：

```rust ignore
#[non_exhaustive]
pub enum RenderOp {
    Draw(PrimitiveRange),
    PushClip(ClipId),
    PopClip,
    BeginLayer(LayerId),
    EndLayer(LayerId),
    Composite(LayerId),
    CustomPass(PassId),
    ExternalSurface(SurfaceId),
    Barrier,
}
```

- **硬屏障分界**：`BeginLayer / EndLayer / Composite`、嵌套圆角遮罩、非标准混合模式、背景滤镜、`CustomPass` 与 `ExternalSurface` 默认构成重排屏障（`Barrier`）。`BoundsTree` 仅在相邻屏障之间、共享同一渲染目标与兼容裁剪链的安全区间内执行乱序合批（违背合批顺序契约将触发 `KUI021`）。
- **组透明度隔离层（Group Opacity Isolation）**：当父容器设置 `0.0 < opacity < 1.0` 且内部可能存在重叠子图元时，引擎自动发射 `BeginLayer -> Draw -> EndLayer -> Composite` 先在离屏中间层合成，再以组透明度一次性混合（避免重叠区 $1 - (1 - 0.5)^2 = 0.75 \neq 0.5$ 的视觉错误）。

## 3. `GpuResourceLedger` 与禁止 `Clone` 的线性 `ResourceLease` 协议

如果 `ResourceLease` 允许 `Clone`，调用方即可先将一个副本 `pin_lease` 钉在当前帧上、再用另一个克隆副本调用 `retire` 提前核销账本字节，甚至将异源账本的租约混入当前帧！因此 KPUI 将 `ResourceLease` 严格定义为**禁止 `Clone` 的线性所有权令牌**，并在 `GpuResourceLedger` 内部维护权威钉住记录：

```mermaid
sequenceDiagram
    participant Pass as Atlas / Canvas / RenderPass
    participant Ledger as GpuResourceLedger (Authoritative Pins)
    participant Backend as RenderBackend (prepare / submit)
    participant GPU as GPU Fence (SubmissionId)

    Pass->>Ledger: 1. 受检分配并签发非 Clone 线性 ResourceLease
    Backend->>Ledger: 2. prepare() 解析字形/资源时逐页即时钉住 (核验 ledger_id + resource_id + device_gen + liveness)
    Ledger-->>Backend: 钉住守卫移入 PreparedFrame (若准备中途失败则自动全部解钉)
    Backend->>GPU: 3. submit(PreparedFrame) 将钉住所有权移交在途 SubmissionId
    GPU-->>Backend: 4. poll_completed() 确认 GPU 栅栏完成
    Backend->>Ledger: 5. 解除 SubmissionId 钉住并安全退役已挂起释放的资源
```

### 三级图形扩展冻结契约概览（零 `.unwrap`）

```rust ignore
use kpui::prelude::*;
use kpui::render::{
    CanvasCtx, CanvasError, CanvasPainter, ExternalSurface, ImportCtx, PassEncoder,
    PassRequirements, PrepareCtx, RenderError, RenderPass, SurfaceError, SurfaceLease,
};
use kpui::scene::{FramePlan, SurfaceId};

#[derive(Debug)]
pub struct WaveformPainter {
    bounds: Rect<Px>,
}

impl CanvasPainter for WaveformPainter {
    fn paint(&self, cx: &mut CanvasCtx<'_>) -> Result<(), CanvasError> {
        cx.fill_rect(self.bounds, Color::from_rgba8_unpremultiplied(64, 160, 255, 255))
    }

    fn paint_bounds(&self) -> Rect<Px> {
        self.bounds
    }
}

#[derive(Debug)]
pub struct SpectrumAotPass;

impl RenderPass for SpectrumAotPass {
    fn requirements(&self) -> PassRequirements {
        PassRequirements::new().with_damage_padding_px(2).with_cpu_fallback(true)
    }

    fn prepare(&mut self, _cx: &mut PrepareCtx<'_>) -> Result<(), RenderError> {
        Ok(())
    }

    fn encode(&self, cx: &mut PassEncoder<'_>) -> Result<(), RenderError> {
        cx.record_draw(1);
        Ok(())
    }

    fn on_device_lost(&mut self) {}
}

#[derive(Debug)]
pub struct VideoDecoderSurface {
    surface: SurfaceId,
    rev: Revision,
}

impl ExternalSurface for VideoDecoderSurface {
    fn acquire(&mut self, _cx: &mut ImportCtx<'_>) -> Result<SurfaceLease, SurfaceError> {
        Ok(SurfaceLease::new(
            self.surface,
            Size::new(DevicePx(1920), DevicePx(1080)),
            self.rev,
        ))
    }

    fn content_version(&self) -> Revision {
        self.rev
    }

    fn is_opaque(&self) -> bool {
        true
    }
}
```
