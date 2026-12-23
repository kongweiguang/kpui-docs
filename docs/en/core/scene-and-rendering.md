<!-- @author kongweiguang -->
# Retained Scene, Glyph Page Pinning, `RenderOp` Barriers & D3D11 / CPU

`kpui_scene`, `kpui_render`, `kpui_hal_d3d11`, and `kpui_renderer_cpu` deliver 4K 240Hz throughput inside a `<= 2.5 MB` binary budget with zero `wgpu` or `naga` dependencies—while closing four subtle rendering hazards by construction: stale glyph UVs after atlas eviction, intra-frame page eviction during glyph preparation, illegal batch reordering across compositing layers, and invalid swapchain partial-present history.

::: info Implementation Status
- **M1 + M2 implemented** (compatible baseline `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`): shared runtime and `FramePlan`, logical retained rendering, `RenderOp` barriers, Win32 + DirectComposition presentation host, four D3D11 AOT `.cso` pipelines, and the `WP-29a` `kernel_scalar` reference rasterizer.
- **WP-07a implemented**: `TestHost` and KUI015 Oracle 1; full three-oracle `WP-07b` verification remains planned.
- **M5 remains planned**: the `WP-29b` `64x64` SIMD CPU backend and WARP occlusion fast path. The M2 D3D11 baseline does not include that WARP optimization path.
:::

## 1. `kpui_scene::FramePlan`, Logical `RetainedGlyph` & Immediate Per-Page Pinning

To keep the crate graph strictly acyclic (`kpui_render --> kpui_scene`), the backend-neutral logical **`FramePlan` lives canonically in `kpui_scene`** (`SceneStore::plan() -> Result<FramePlan, SceneError>`) and is consumed unidirectionally by `kpui_render::RenderBackend::prepare(&FramePlan, ...)`.

Embedding physical `atlas_uv` coordinates permanently in retained chunks—or waiting until all glyphs in a frame are resolved before pinning atlas pages—creates two bugs: evicted pages corrupt clean UI scopes, and resolving a later glyph miss can evict a page resolved earlier in that same `prepare()` pass. KPUI enforces **immediate per-page linear pinning**:

| Layer | Representation | Ownership & Linear Residency Protocol |
| --- | --- | --- |
| `kpui_scene` | `RetainedGlyph` & `FramePlan` | Stores stable `Q6` (`1/64 px`) logical `GlyphCacheId(u64)`, placement, color, transform/clip IDs, barrier-delimited `RenderOp`s, and `DamageRect`s—zero physical UVs or native GPU pointers |
| `kpui_render` | Non-`Clone` Linear `ResourceLease` | `ResourceLease` is **strictly non-`Clone`**! `GpuResourceLedger` holds authoritative pin records and validates ledger identity, resource identity, `DeviceGeneration`, and liveness together, making cloned-lease premature retirement or foreign-ledger spoofing impossible (`KUI020`) |
| `prepare -> submit` | Immediate Per-Page Atlas Pinning | As `prepare()` resolves each glyph, its target atlas page is **pinned immediately** and its guard transfers into `PreparedFrame` (releasing all pins cleanly if preparation fails), then into the in-flight `SubmissionId` until `poll_completed()` retires the GPU fence—so later misses in the same frame can never evict earlier pages |

## 2. `RenderOp` Compositing Barriers, Group Opacity & `BoundsTree`

UI trees naturally alternate `Card Quad A -> Text A -> Card Quad B -> Text B`. `SceneStore::plan` lowers the retained tree into an explicit `RenderOp` stream (`Draw`, `PushClip/PopClip`, `BeginLayer/EndLayer/Composite`, `CustomPass`, `ExternalSurface`, `Barrier`):

1. **Barrier-Bounded Spatial Batching (`BoundsTree`)**:
   - Out-of-order batching runs strictly within a **single barrier-free region** sharing identical render target, blend semantics, and clip ancestry.
   - Conservative device-space coverage bounds (including drop shadows, strokes, `+1px` AA fringes, and overhang-safe glyph `ink_bounds`) append in painter order when the latest intersecting batch $b_{\text{dep}}$ shares the exact `BatchKey` with no higher intersecting batch, and otherwise select a compatible successor batch strictly after $b_{\text{dep}}$ (`KUI021`).
2. **Group Opacity Layer Isolation**:
   - Applying `opacity = 0.5` per child across two overlapping opaque children produces $1 - (1 - 0.5)^2 = 0.75$ coverage instead of `0.5`. Whenever a group with `0.0 < opacity < 1.0` can contain overlapping primitives, the planner emits `BeginLayer -> Draw -> EndLayer -> Composite` to composite the group once from an isolated intermediate surface.

## 3. Exact `i128` Damage Merging & DirectComposition `FLIP_SEQUENTIAL`

```mermaid
flowchart LR
    Delta["Node Change: D = expand(old_ink ∪ new_ink)"] --> Clip["Clip to Physical Surface & i64 Edge / Exact i128 Area Math"]
    Clip --> Merge["add_damage_rect: Empty Guard + Union Intersections, Cap <= 4 via Min Wasted Area"]
    Merge --> Check{"Per-Surface Ring needs_full_present?"}
    Check -->|Yes: Init / Step or Intra-Step Resize / Recovery / Uncloak / Age > 4| Full["Full Viewport Redraw, Present1 + DComp Commit, Reset needs_full_present"]
    Check -->|No: Proven Buffer History| Partial["Union Buffer-Age Damage Ring & Present1 Dirty Rects"]
```

- **Exact `i128` Non-Overlapping Damage**: Mutations union `old_ink ∪ new_ink`, guard against empty rectangles first, widen `i32` edges to `i64` for extents and **`i128` for exact areas** (zero saturation or overflow), and output `<= 4` pairwise **zero-overlap** `DamageRect`s.
- **`WS_EX_NOREDIRECTIONBITMAP` + `DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL` + Per-Surface `DamageHistoryRing`**:
  - The main window and every independent `Popup` surface maintain separate `DamageHistoryRing`s (advancing only after `Present1` succeeds), paired with independent-axis `256px` hysteresis `SurfaceExtent` and non-blocking `+350 ms` timer-scheduled device-loss recovery.

## 4. Adaptive Scrolling, D3D11 AOT & Reference-First CPU (`WP-29a -> WP-07b -> WP-29b`)

1. **Three-Tier Scrolling**: ① `TransformOnly` matrix updates for resident small panels; ② `RetainedCommandReplay` (default for editors and million-row lists) paired with 120ms wheel `HoverFreeze` (suppressing hover repaints while keeping spatial hit matrices live); ③ on-demand `512x512` `RasterTiles` (`<= 16 MiB` global cap) solely for dense `> 2,000`-primitive vector canvases.
2. **D3D11 AOT `.cso` Pipelines & Planned WARP `OpaqueCore` Culling**: M2 implements offline `AnalyticQuad`, `MonoGlyph`, `ColorSprite`, and `LayerComposite` pipelines. M5 plans WARP software-adapter detection and conservative `R_max + 1px` inset occlusion culling.
3. **M2 Reference-First `64x64` L1-Tile CPU Ground Truth**: M2 delivers the 100% Safe Rust 7-step premultiplied-sRGB scalar reference rasterizer **`WP-29a` `kernel_scalar`** first, giving future `WP-07b` KUI015 Oracle 3 an executable pixel baseline. M5 plans the `WP-29b` `64 × 64 × 4B = 16 KiB` L1-resident AVX2/NEON `kernel_simd` and Windows DIB acceleration.
