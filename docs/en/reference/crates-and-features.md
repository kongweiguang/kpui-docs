<!-- @author kongweiguang -->
# Crate Matrix & Feature Flags

The `kpui` Cargo workspace contains **28 packages**: **24 focused library crates** (including Tier-1 `kpui_style`), **2 standalone CLI tools** (`kpui_bench` and `kpui_mcp`), and **2 workspace example packages** (`hello_counter` and `stress_10k_240hz`).

::: info Implementation Status
- **M1 + M2 are implemented** and pinned to compatible revision `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`; WP-15 added the second example package and verified the PE, heap, warm zero-allocation, and latency gates.
- Full three-oracle `WP-07b`, M3 (IME, B+Tree virtualization, widget families), and M5 (SIMD CPU, WARP, inspection tools) remain planned.
- `kode` application functionality remains in its separate repository and starts at M4 after framework acceptance.
:::

## 1. Acyclic Layered Dependency Graph (1:1 with `Cargo.toml`)

Arrows point from consumer to dependency (`FramePlan` resides in `kpui_scene` and is consumed unidirectionally by `kpui_render`, preventing scene/render cycles):

```mermaid
flowchart TD
    T["kpui_types (Tier-0: Zero-Dep Primitives)"]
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

    FAC["kpui (Public Facade & Runtime)"] --> K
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

    TST["kpui_test (Headless TestHost / 3 Oracles)"] --> FAC
    TST --> D
    TST --> TP
    TST --> CPU
```

## 2. Complete 28-Package Workspace Inventory (24 Libraries + 2 Tools + 2 Examples)

### A. 24 Library Crates (`crates/`)

| # | Crate | Layer | Canonical Ownership & Dependency Boundary |
| --- | --- | --- | --- |
| 1 | `kpui` | Facade | Public API re-exports, `prelude`, feature gating, and runtime assembly |
| 2 | `kpui_types` | Tier-0 Primitives | Zero third-party deps: 4 orthogonal 64-bit IDs (`RowKey(NonZeroU64)`), `DirtyFlags`, `GlyphCacheId`, geometry & `ScaleFactor::snap_partition_edges`, color, `StateMask` |
| 3 | `kpui_style` | Tier-1 Style | Zero third-party deps: `LayoutStyle`, `PaintStyle`, `ColorVal`, `Palette`, finite-validated `StyleTable` & invalidation rules |
| 4 | `kpui_kernel` | Tier-1 Kernel | 32B `Slot`, `SlotPagePool`, `ScopePayloadBank`, `ReconcileKey`, `StoreState` checkpoint/rollback, `PhaseGuard`, `RouteId`, 7-hook `ComponentDriver` |
| 5 | `kpui_text` | Tier-1 Typography | `TextBackend` (`supports_background_shaping`), `ParagraphLayout::build_checked` (`Q6` `1/64 px` raster keys), 6-tier dual-ledger caches, `TextSession` IME |
| 6 | `kpui_platform` | Tier-1 Platform | `PlatformHost`, `PlatformPopupHost`, `WindowConfig`, 256px hysteresis `SurfaceExtent`, and 0-idle wakeup contracts |
| 7 | `kpui_diagnostics` | Tier-1 Diagnostics | `KUI001–KUI025` causal geometric & runtime linter (frozen severities & `causes` graph), `@rev` semantic dumps, zero-`serde` JSON writer |
| 8 | `kpui_ext` | Tier-1 Extensions | `40B SpecChunkHeader + 32B SpecNodeRecordV1 + 16B SpecActionRecordV1` LE wire schema, host-owned `validate_spec_chunk`, `CapabilityPolicy`, `PluginTransport` |
| 9 | `kpui_layout` | Tier-2 Layout | Piecewise-linear water-filling solver, 16B `LayoutMemo` firewall, `LayoutAlgorithm`, inline-directory B+Tree `VirtualIndex` (`64,544 B` initial 1M-row tree) |
| 10 | `kpui_scene` | Tier-2 Retained Scene | **Canonical owner of `FramePlan`**, logical `RetainedGlyph`, `RenderOp` barriers & group-opacity isolation, `BoundsTree`, `i128` `DamageRect` merger, scroll planner |
| 11 | `kpui_render` | Tier-2 Render Seam | Consumes `kpui_scene::FramePlan`: `RenderBackend`, `GpuResourceLedger`, non-`Clone` linear `ResourceLease` (immediate per-page pinning), `CanvasPainter`/`RenderPass`/`ExternalSurface` |
| 12 | `kpui_shader_build` | Tier-0/2 Build Helper | Offline `build.rs` HLSL compiler (`D3DCompile(O3)` + `D3DStripShader`) and `.cso` bytecode manifest verifier |
| 13 | `kpui_base` | Tier-3 Headless Base | Zero-visual-bias controls, pointer capture, overlay `Esc` stack & focus return, `32+32` `KeyContextFlags`, `ChordKeymap` |
| 14 | `kpui_platform_windows` | Tier-2/3 Native Host | Win32 + DirectComposition `WS_EX_NOREDIRECTIONBITMAP`, Snap Layouts, IMM32/TSF bridge, non-activating popups, UIA bridge |
| 15 | `kpui_hal_d3d11` | Tier-5 GPU Backend | Native Direct3D 11 backend, 4 AOT pipelines, `FLIP_SEQUENTIAL` + per-surface `DamageHistoryRing`, WARP `OpaqueCore` culling, `+350 ms` timer recovery |
| 16 | `kpui_renderer_cpu` | Tier-5 CPU Backend | `WP-29a` 100% Safe Rust `kernel_scalar` reference rasterizer (built ahead of `WP-07b`) + `WP-29b` `64x64` (`16 KiB` L1) AVX2/NEON `kernel_simd` |
| 17 | `kpui_text_windows` | Tier-2/3 Native Text | OS-resident `DirectWrite` concurrent shaper, system font fallback, linear `R8_UNORM` grayscale/ClearType rasterizer (`0 KB` dictionaries) |
| 18 | `kpui_text_portable` | Tier-2/3 Portable Text | `HarfRust` + `Skrifa` + pinned font manifest deterministic cross-OS shaper and software outline rasterizer |
| 19 | `kpui_kit` | Tier-4 Theme Kit | `#[non_exhaustive] ThemeTokens`, zero-`serde` VS Code JSONC theme subset parser, and styled desktop controls |
| 20 | `kpui_dock` | Tier-5 Family | **Zero internal features**: split/tab `DockTree`, persistent `PanelDescriptor`, and portable live `ScopeId` transfer |
| 21 | `kpui_data` | Tier-5 Family | **Zero internal features**: virtualized `FlatTreeEntry` projections, data tables, and stable column sorting |
| 22 | `kpui_canvas` | Tier-5 Family | **Zero internal features**: retained 2D vector `RetainedPathId`, camera transforms, and spatial picking |
| 23 | `kpui_inspect` | Tier-5 Inspector | Authenticated local loopback inspection bridge compiled exclusively under `feature = "inspect"` (`0 B` in production) |
| 24 | `kpui_test` | Tier-7 Test Host | Headless deterministic `TestHost`, manual clock, `Budget` gates, and the 3 `KUI015` Equivalence Oracles (`WP-07b`) |

### B. 2 Standalone CLI Tools (`tools/`) & 2 Examples (`examples/`)

| # | Package Path & Name | Target Kind | Purpose |
| --- | --- | --- | --- |
| 25 | `tools/kpui_bench` (`kpui_bench`) | External CLI binary | ABI self-test, workspace policy audit (`--check-policy`), docs & `rustdoc --test` verification (`--verify-markdown`), PE size & 240Hz gates |
| 26 | `tools/kpui_mcp` (`kpui_mcp`) | External CLI binary | 7-tool stdio Model Context Protocol sidecar server connecting to dev builds compiled with `inspect` |
| 27 | `examples/hello_counter` (`hello_counter`) | Workspace example package | M1 + M2 headless smoke and optional `--desktop` counter, run with **`cargo run -p hello_counter`** |
| 28 | `examples/stress_10k_240hz` (`stress_10k_240hz`) | Workspace example package | WP-15 10k-node runtime stress fixture, run with **`cargo run -p stress_10k_240hz`** |

## 3. All 12 Cargo Feature Flags on the `kpui` Facade

`default = ["desktop", "gpu", "text-native", "kit"]` targets production Windows desktop apps. Every optional capability compiles to `0` bytes when disabled:

| Feature Flag | In `default`? | Enabled Subsystem | Cost When Disabled |
| --- | --- | --- | --- |
| `desktop` | Yes | `kpui_platform_windows` native windowing & DirectComposition bridge | `0 B` |
| `gpu` | Yes | `kpui_hal_d3d11` Direct3D 11 AOT hardware & WARP renderer | `0 B` |
| `cpu` | No | `kpui_renderer_cpu` `64x64` L1-tile scalar/SIMD software renderer | `0 B` |
| `text-native` | Yes | `kpui_text_windows` OS-resident `DirectWrite` typography | `0 B` |
| `text-portable` | No | `kpui_text_portable` deterministic `HarfRust + Skrifa` shaper | `0 B` (never linked into default desktop binaries) |
| `kit` | Yes | `kpui_kit` design tokens, JSONC theme loader, and styled widgets | `0 B` (`kpui_style` + `kpui_base` remain available) |
| `dock` | No | `kpui_dock` split/tab docking family (implies `kit`) | `0 B` |
| `data` | No | `kpui_data` virtual tree and table family (implies `kit`) | `0 B` |
| `canvas` | No | `kpui_canvas` retained 2D vector canvas family (implies `kit`) | `0 B` |
| `ext` | No | `kpui_ext` `SpecChunk` v1 wire protocol & `PluginTransport` | `0 B` |
| `diagnostics` | No | Full offline causal geometric analyzer passes & extended `@rev` reports (core `DiagCode` / `Diagnostic` always available) | Production builds retain compact structured codes only |
| `inspect` | No | `kpui_inspect` local loopback live inspection endpoint for `kpui_mcp` | **Strictly `0 B` in release artifacts** |

### Canonical Feature Matrix Verification Commands

```powershell
# 1. Production Windows Direct3D 11 desktop build
cargo check -p kpui --no-default-features --features desktop,gpu,text-native,kit

# 2. Ultra-compact GPU-free Windows software-rendered utility
cargo check -p kpui --no-default-features --features desktop,cpu,text-native

# 3. Cross-OS headless deterministic CI verification profile
cargo check -p kpui --no-default-features --features cpu,text-portable,diagnostics
```
