<!-- @author kongweiguang -->
# Architecture & Crates

The KPUI workspace follows a **strictly acyclic layered graph** with **28 packages**: 24 library crates, 2 standalone CLI tools, and 2 example member packages.

```mermaid
flowchart TD
    Facade["kpui (Facade)"] --> Kit["kpui_kit / kpui_base"]
    Facade --> Families["kpui_dock / kpui_data / kpui_canvas"]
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

## 1. All 28 Workspace Packages

| Tier | Package | Responsibility |
| --- | --- | --- |
| **Tier 0 Primitives** | `kpui_types` | Zero-dep IDs, keys, geometry, `DirtyFlags`, `ScaleFactor` |
| **Tier 1 Contracts** | `kpui_style` | Flyweight `StyleTable`, `Palette`, `ColorVal`, `VariantSet` |
| | `kpui_kernel` | 32B `Slot`, `SlotWriter`, `StoreState`, `ComponentDriver`, `Route`, phases |
| | `kpui_text` | `TextBackend`, `Arc<ParagraphLayout>`, and `TextSession` IME |
| | `kpui_platform` | `PlatformHost`, `PlatformPopupHost`, window/event traits |
| | `kpui_diagnostics` | `KUI001–KUI025` codes, source sites, structured reports |
| | `kpui_ext` | `SpecChunk v1` wire format, host `validate_spec_chunk`, `PluginTransport` |
| **Tier 2 Engine** | `kpui_layout` | Five-pass solver, `LayoutAlgorithm`, shared-edge snapping, virtual index |
| | `kpui_scene` | `FramePlan`, retained scene, `RenderOp` barriers, damage rects |
| | `kpui_render` | `RenderBackend`, `ResourceLease`, `CanvasPainter`, `RenderPass`, `ExternalSurface` |
| | `kpui_shader_build` | Offline HLSL-to-`.cso` build-time shader compiler |
| | `kpui_base` | Headless atoms, focus traps, chord keymaps, overlays, drag-drop |
| **Tier 3 Backends & Kit** | `kpui_platform_windows` | Win32 / DWM / DirectComposition / IMM32 / UIA host |
| | `kpui_hal_d3d11` | Direct3D 11 + AOT `.cso` GPU backend & WARP `TilePolicy` |
| | `kpui_renderer_cpu` | Pure-safe scalar reference & CPU rasterizer |
| | `kpui_text_windows` | DirectWrite native text backend |
| | `kpui_text_portable` | Deterministic portable text backend |
| | `kpui_kit` | Desktop controls, inputs, overlays, `ThemeTokens`, VS Code theme loader |
| **Tier 4 Families** | `kpui_dock` | Split/tab docking & snapshots (zero internal features) |
| | `kpui_data` | Virtual trees, 500k-row tables & selection (zero internal features) |
| | `kpui_canvas` | Retained 2D vector canvas, camera & picking (zero internal features) |
| **Tier 5 Facade & Test** | `kpui` | Unified facade and `prelude` |
| | `kpui_inspect` | Authenticated loopback inspection wire protocol |
| | `kpui_test` | Deterministic `TestHost`, manual clock & equivalence oracles |
| **CLI Tools** | `kpui_bench` | Policy gate, benchmarks & Markdown rustdoc verifier |
| | `kpui_mcp` | Standalone MCP stdio inspection sidecar |
| **Examples** | `hello_counter` | Minimal headless / `--desktop` / `--inspect-serve` example |
| | `stress_10k_240hz` | 10,000-node stress & latency benchmark fixture |

## 2. `kpui` Facade Features (12 Flags)

Default: `default = ["desktop", "gpu", "text-native", "kit"]`

| Feature | Effect |
| --- | --- |
| `desktop` | Enables native Windows host (`kpui_platform_windows`) |
| `gpu` | Enables Direct3D 11 AOT GPU backend (`kpui_hal_d3d11`) |
| `cpu` | Enables built-in CPU rasterizer (`kpui_renderer_cpu`) |
| `text-native` | Enables Windows DirectWrite (`kpui_text_windows`) |
| `text-portable` | Enables deterministic portable text (`kpui_text_portable`) |
| `kit` | Enables standard desktop controls & themes (`kpui_kit`) |
| `dock` | Enables docking family (implies `kit`) |
| `data` | Enables virtual tree & table family (implies `kit`) |
| `canvas` | Enables retained 2D vector canvas family (implies `kit`) |
| `ext` | Enables `SpecChunk v1` plugin protocol |
| `diagnostics` | Enables full geometry & causal lint scanning |
| `inspect` | Enables authenticated loopback inspect endpoint (implies `diagnostics`) |

## 3. Licensing & Compatibility

- **`kpui` & `kpui-docs`**: `Apache-2.0`
- **Rust**: MSRV `1.95` · Edition `2024`
- **Evolution**: Pre-1.0 follows `0.minor.patch`. Public cross-seam structs keep private fields + `with_*` builders + getters + `#[non_exhaustive]`.

Next: [Releases & Roadmap](/en/reference/changelog/).
