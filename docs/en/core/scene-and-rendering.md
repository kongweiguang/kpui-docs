<!-- @author kongweiguang -->
# Retained Scene, D3D11 AOT & CPU

`kpui_scene` and `kpui_render` combine SoA SIMD `BoundsTree` out-of-order batching, non-overlapping minimum-wasted-area `DamageRect` merging (`MAX_DAMAGE_RECTS = 4`), `GpuResourceLedger` VRAM accounting, build-time AOT `.cso` Direct3D 11 pipelines (with automatic `0x1414:0x8c` WARP occlusion fast-paths), and a standalone `64x64` (`16 KiB` L1-resident) SIMD CPU software rasterizer.
