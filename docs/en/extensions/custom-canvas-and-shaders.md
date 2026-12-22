<!-- @author kongweiguang -->
# Custom Canvas, AOT Shaders & External Surfaces

When analytic rounded quads (`AnalyticQuad`), monochrome glyphs (`MonoGlyph`), and color sprites (`ColorSprite`) are not enough—for example, when rendering Git commit graphs, million-sample waveforms, custom HLSL audio spectrograms, or hardware-decoded video streams—you never need to patch `kpui_scene` or pull in `wgpu` and `naga`. KPUI provides a **three-tier custom graphics escalation ladder** in `kpui_render` and `kpui_shader_build`, backed by `kpui_scene::FramePlan` `RenderOp` compositing barriers and **non-`Clone` linear `ResourceLease` VRAM accounting**.

::: info Implementation Status
- **`v0.1` Compiled Contract Baseline**: `kpui_scene::FramePlan`, `GpuResourceLedger`, non-`Clone` linear `ResourceLease`, `ShaderTarget`, `RetainedPathId`, and the frozen `CanvasPainter` (`CanvasError`), `RenderPass`, and `ExternalSurface` (`SurfaceError`) seam traits.
- **`M2–M3 / M5` Engine Implementation Target**: Operational `CanvasCtx` / `PassEncoder` / `ImportCtx` hardware encoding, immediate per-page atlas pinning, `ResourceLease` fence retirement, and deterministic CPU scalar fallbacks.
:::

## 1. Three-Tier Custom Graphics Escalation Ladder

| Tier | Open Seam (`kpui_render`) | Primary Use Cases | Size & Runtime Characteristics |
| --- | --- | --- | --- |
| **Level 1 · Retained Vector Canvas** | `CanvasPainter` (`paint -> Result<(), CanvasError>`, with `kpui_canvas`) | Node graphs, charts, flamegraphs, diagrams | Geometry stays retained in content coordinates; camera pan/zoom updates only `TransformTable`, promoting to `512x512` tiles only under sustained load |
| **Level 2 · Build-Time AOT Shaders** | `RenderPass` + `kpui_shader_build` | Custom GPU visualization, procedural meshes, effects | Offline `build.rs` compilation into stripped `.cso` bytecode (`2–6 KB` per shader), **0 runtime shader compiler, 0 `naga` bloat** |
| **Level 3 · Zero-Copy External Surfaces** | `ExternalSurface` (`acquire -> Result<SurfaceLease, SurfaceError>`) | Hardware video frames, shared DXGI textures, native child surfaces | Imports D3D11/DXGI shared textures via `SurfaceLease` with zero CPU copies, tracking dirty composites via `content_version() -> Revision` |

### Level 1: `CanvasPainter` Retained Vector Paths

Instead of re-tessellating thousands of Bézier segments on the CPU every frame, `CanvasPainter: Debug + Send + Sync + 'static` retains paths by `RetainedPathId`:

- `paint(&self, cx: &mut CanvasCtx<'_>) -> Result<(), CanvasError>` re-encodes path geometry only when domain data revisions advance.
- Viewport panning and zooming mutate a single camera affine entry in `TransformTable`.
- `paint_bounds(&self) -> Rect<Px>` reports conservative coverage including stroke widths and joins so partial-redraw damage scissors never clip outer fringes.

### Level 2: `RenderPass` & Build-Time AOT `.cso` via `kpui_shader_build`

To keep stripped Windows GPU binaries `<= 2.5 MB`, KPUI forbids runtime shader compilers:

1. **Offline HLSL Compilation & Stripping**: Extension crates invoke `kpui_shader_build` in `build.rs` targeting `ShaderTarget::DxbcSm50` via system `d3dcompiler_47.dll` (`D3DCOMPILE_OPTIMIZATION_LEVEL3` + `D3DStripShader` to strip reflection and debug blobs). Non-Windows CI hosts validate pinned bytecode manifests deterministically.
2. **Declared `PassRequirements` & CPU Fallback**: Every custom pass declares target formats, backdrop read dependencies, damage padding, and a CPU fallback policy so headless `TestHost` verification remains deterministic.
3. **Device-Loss Recovery**: Upon `DXGI_ERROR_DEVICE_REMOVED`, the backend invokes `RenderPass::on_device_lost(&mut self)`, invalidating stale `DeviceGeneration` handles and transparently rebuilding pipeline state on recovery.

### Level 3: `ExternalSurface` Zero-Copy Texture Import

`ExternalSurface::acquire(&mut self, cx: &mut ImportCtx<'_>) -> Result<SurfaceLease, SurfaceError>` imports external DXGI shared textures or hardware decoder frames directly into the logical UI tree, inheriting parent layout bounds, rounded clipping, and Z-order occlusion without intermediate CPU copies.

## 2. `kpui_scene::FramePlan` & Explicit `RenderOp` Compositing Barriers

`kpui_scene::SceneStore::plan` produces the logical **`FramePlan`** (canonically owned by `kpui_scene` to preserve `kpui_render --> kpui_scene` acyclicity) lowering the retained tree into an explicit `RenderOp` stream:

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

- **Hard Reordering Boundaries**: `BeginLayer / EndLayer / Composite`, nested rounded clip masks, non-standard blend modes, backdrop filters, `CustomPass`, and `ExternalSurface` act as explicit barriers. `BoundsTree` batches primitives strictly within a single barrier-free region sharing identical target, blend mode, and clip ancestry (violations emit `KUI021`).
- **Group Opacity Layer Isolation**: Applying `opacity = 0.5` individually to two overlapping opaque children produces $1 - (1 - 0.5)^2 = 0.75$ effective alpha in their overlap region instead of `0.5`. KPUI isolates group opacity `0.0 < opacity < 1.0` into an intermediate offscreen layer (`BeginLayer -> Draw -> EndLayer -> Composite`) whenever children can overlap.

## 3. `GpuResourceLedger` & Non-`Clone` Linear `ResourceLease` Protocol

If `ResourceLease` implemented `Clone`, caller code could pin one copy into a frame while retiring its duplicate—reporting zero live bytes while the GPU still samples the allocation—or pass a foreign ledger's lease across boundaries. KPUI makes `ResourceLease` **strictly non-`Clone` linear ownership** backed by authoritative pin records in `GpuResourceLedger`:

```mermaid
sequenceDiagram
    participant Pass as Atlas / Canvas / RenderPass
    participant Ledger as GpuResourceLedger (Authoritative Pins)
    participant Backend as RenderBackend (prepare / submit)
    participant GPU as GPU Fence (SubmissionId)

    Pass->>Ledger: 1. Checked allocation mints non-Clone linear ResourceLease
    Backend->>Ledger: 2. prepare() pins each resolved page immediately (verifies ledger_id + resource_id + device_gen + liveness)
    Ledger-->>Backend: Pin guards move into PreparedFrame (auto-released if preparation fails)
    Backend->>GPU: 3. submit(PreparedFrame) transfers pin ownership to in-flight SubmissionId
    GPU-->>Backend: 4. poll_completed() confirms GPU fence completion
    Backend->>Ledger: 5. Release SubmissionId pins & finalize deferred retirements
```

### Frozen Custom Graphics Seam Sketch (Zero Unwrap)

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
