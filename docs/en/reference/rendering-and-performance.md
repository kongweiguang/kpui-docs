<!-- @author kongweiguang -->
# Rendering & Performance

KPUI emits one hardware-agnostic **`kpui_scene::FramePlan`** and pairs it with either the native GPU backend or the built-in CPU rasterizer, complete with a **256 KiB 9-slice Gaussian shadow cache** and dual-stop vertical gradients.

```mermaid
flowchart LR
    Scene["kpui_scene::FramePlan (logical ops + barriers)"] --> D3D["kpui_hal_d3d11 (Direct3D 11 + DComp, AOT .cso)"]
    Scene --> CPU["kpui_renderer_cpu (scalar ref + 64x64 SIMD L1-Tile)"]
    D3D --> Win["Windows SwapChain (FLIP_SEQUENTIAL, no redirection bitmap)"]
    CPU --> DIB["DIB bitmap / headless RgbaBuffer"]
```

## 1. Choosing Between GPU and CPU Backends

| Property | `gpu` (`kpui_hal_d3d11`, default) | `cpu` (`kpui_renderer_cpu`) |
| --- | --- | --- |
| **Best for** | High-refresh desktop apps, shadows & compositing | Headless tests, GPU-less hosts, tiny utilities |
| **Graphics deps** | System `d3d11.dll` + stripped `.cso` shaders | **Zero GPU driver dependency** |
| **Shader size** | 9 stripped `.cso` files ≈ **10.7 KB** total | Pure Rust rasterizer |
| **No-GPU systems** | D3D11 WARP software adapter + `TilePolicy` (parity-verified against `kernel_scalar`) | Runs directly on CPU |

## 2. Residency & Compositing Correctness

- **Explicit `RenderOp` barriers**: group opacity layers, nested rounded clips, custom `RenderPass` stages, and external surfaces enforce strict ordering.
- **Immediate per-page `ResourceLease` pinning**: each resolved glyph page is verified and linearly leased during frame preparation.
- **9-slice shadow cache & vertical gradients**: bounded `256 KiB` Gaussian shadow cache and zero-branch dual-stop vertical gradients.
- **Zero GDI redirection bitmap**: `WS_EX_NOREDIRECTIONBITMAP` saves ~33 MB on 4K displays.

## 3. Measured Baseline (`stress_10k_240hz`)

| Metric | Latest | Gate Limit |
| --- | --- | --- |
| **Stripped Windows PE size** | `260,096 B` (~254 KB) | `<= 2,500,000 B` (2.5 MB) |
| **10k-node heap footprint** | **1.40 MiB** class with compact `NodeLocator` & bounded tx journal (prior baseline `2,270,727 B`) | `<= 3,145,728 B` (3.00 MiB) |
| **Warm per-frame allocations** | `0` allocs / `0 B` | `0` |
| **Frame latency (60 warmup, 1,000 samples)** | `p50 = 0.1 us` · `p95 = 0.2 us` · `p99 = 0.2 us` · `p99.9 = 0.3 us` | `p95 <= 1,150 us` |
| **Total AOT shaders** | `10,680 B` (9 `.cso` binaries) | `<= 60 KB` |

## 4. Running `kpui_bench`

```powershell
# Self-test
cargo run -p kpui_bench -- --self-test

# 10k-node gate with JSON output
cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json

# Workspace policy scan (unsafe allowlist, file sizes, banned deps, comment policy)
cargo run -p kpui_bench -- --check-policy

# Verify bilingual routes, Agent Skill bundle, and real rustdoc compilation
cargo run -p kpui_bench --features kpui/cpu,kpui/text-portable,kpui/kit,kpui/dock,kpui/data,kpui/canvas,kpui/ext,kpui/diagnostics,kpui/inspect -- --verify-markdown ../kpui-docs/docs
```

Next: [Architecture & Crates](/en/reference/architecture-and-crates/).
