<!-- @author kongweiguang -->
# Architecture, Anti-Patterns & Engineering Guardrails

Contents: 28-package acyclic crate graph & 12 `kpui` features, 10 common LLM anti-patterns, 7 public type classes, dependency allowlist/blacklist, `unsafe` 7-category / 8-path allowlist, workspace policy rules, and `kpui_bench` CLI & budgets.

## 1. Acyclic Crate Topology (28 Workspace Packages)

| Tier | Package | Responsibility |
| --- | --- | --- |
| **Tier 0** | `kpui_types` | Zero-dep IDs, keys, geometry, `MAX_LAYOUT_EXTENT_PX`, `ImeTargetSnapshot`, `DirtyFlags` |
| | `kpui_shader_build` | Offline HLSL-to-`.cso` build-dependency compiler for `kpui_hal_d3d11` |
| **Tier 1** | `kpui_style` | Flyweight `StyleTable`, `Palette`, `ColorVal`, `VariantSet` (deps: `kpui_types` only) |
| | `kpui_kernel` | 32B `Slot`, `SlotWriter`, `StoreState`, `ComponentDriver`, `Route`, `PhaseGuard` |
| | `kpui_text` | `TextBackend`, `Arc<ParagraphLayout>`, `ParagraphLayout::build_checked`, `TextSession` |
| | `kpui_platform` | `PlatformHost`, `PlatformPopupHost`, `WindowConfig`, `CoalescedWaker` |
| | `kpui_diagnostics` | `KUI001`–`KUI025` codes, structured reports (`full-linter` feature) |
| | `kpui_ext` | `SpecChunk v1` wire format, host `validate_spec_chunk`, `PluginTransport` |
| **Tier 2** | `kpui_layout` | 5-pass solver, `LayoutAlgorithm`, shared-edge snapping, `VirtualIndex` |
| | `kpui_text_windows` | Windows DirectWrite backend (0 KB bundled dicts) |
| | `kpui_text_portable` | Deterministic portable text backend (`TestHost` / CI) |
| | `kpui_platform_windows` | Win32, DirectComposition, IMM32/TSF, UIA COM host |
| **Tier 3** | `kpui_scene` | `FramePlan`, `RetainedGlyph`, `RenderOp` barriers, `BoundsTree`, `DamageRect` |
| | `kpui_base` | Headless atoms, focus traps, chord keymaps, overlays, drag-and-drop |
| **Tier 4** | `kpui_render` | `RenderBackend`, `GpuResourceLedger`, `ResourceLease`, `CanvasPainter`/`RenderPass`/`ExternalSurface` |
| | `kpui_kit` | Desktop controls, inputs, overlays, `ThemeTokens`, `parse_vscode_theme` |
| **Tier 5** | `kpui_hal_d3d11` | Direct3D 11 AOT `.cso` backend, WARP `TilePolicy`, device recovery |
| | `kpui_renderer_cpu` | Pure-safe scalar reference rasterizer + CPU fast path |
| | `families/kpui_dock` | Split/tab docking & snapshots *(empty `[features]`)* |
| | `families/kpui_data` | Virtual trees, tables & selection *(empty `[features]`)* |
| | `families/kpui_canvas` | Retained 2D vector canvas *(empty `[features]`)* |
| **Tier 6** | `kpui` | Facade & `prelude` (12 flags below) |
| **Tier 7** | `kpui_inspect` | Authenticated loopback inspection protocol *(zero `kpui` dep)* |
| | `kpui_test` | Headless `TestHost`, manual clock, 3-oracle `KUI015` |
| **Tools** | `kpui_bench`, `kpui_mcp` | Standalone external CLI processes *(never depended on by crates)* |
| **Examples** | `hello_counter`, `stress_10k_240hz` | Workspace member binaries (run with `cargo run -p <name>`) |

**12 `kpui` Cargo features** (`default = ["desktop", "gpu", "text-native", "kit"]`):
`desktop`, `gpu`, `cpu`, `text-native`, `text-portable`, `kit`, `dock` *(implies `kit`)*, `data` *(implies `kit`)*, `canvas` *(implies `kit`)*, `ext`, `diagnostics` *(forwards `kpui_diagnostics/full-linter`)*, `inspect` *(implies `diagnostics`)*.

## 2. Ten Common LLM Anti-Patterns (Wrong vs Right)

1. **Nested generic / `'a` lifetime views** (`iced`/`Xilem` habit):
   ```rust,ignore
   // WRONG: lifetime infection, monomorphization bloat, per-row heap closure
   pub fn row<'a, M>(item: &'a Entry, on_click: impl Fn(RowKey) -> M + 'a) -> Row<'a, Text<'a>, M>
   ```
   **RIGHT**: emit flat monomorphic slots into `&mut SlotWriter` and attach `route.bind(row_key)`.
2. **Global string interner for 240 Hz dynamic text / incomplete `ChunkDiff`**: leaks memory and causes false `identical_skip`. **RIGHT**: write dynamic strings via `text_fmt` into chunk-owned `ScopePayloadBank`; diff slots + payload bytes + bindings + revisions.
3. **Mutating state inside `emit` / `layout` or skipping `tx.changed`**: corrupts phases (`KUI018`) or produces stale UI. **RIGHT**: mutate only in `Phase::Reduce` and declare `tx.changed(TopicId(n))`.
4. **Screen index keys or auto-salting duplicates**: scrambles focus/selection after sort and hides bugs. **RIGHT**: `RowKey::new(id)` + `ui.row(...)`; duplicate sibling `LocalNodeKey`s reject transactionally with `KUI001`.
5. **Giant monolithic `Scope`**: > 512 slots triggers `KUI013`. **RIGHT**: split independent regions via `ui.component(key, driver_id, props)`.
6. **Flat `Vec<f32>` or static `index / 256` virtual lists**: inserting at row 0 shifts every block. **RIGHT**: use `VirtualIndex` + `RowChange` + `realize_viewport`.
7. **Caching raw atlas UVs in `kpui_scene` or delaying `pin_lease`**: causes silent glyph corruption on eviction. **RIGHT**: retain logical `RetainedGlyph`, pin atlas pages immediately during `RenderBackend::prepare`.
8. **`i32` overflow in `DamageRect` or per-child opacity multiplication**: overlapping alpha becomes `0.75` instead of `0.5`. **RIGHT**: compute exact `i128` damage areas from `i64` deltas; isolate group opacity with explicit `RenderOp` barriers.
9. **Independent floating-point rounding at fractional DPI**: leaves 1px gaps at `1.25x`/`1.5x`. **RIGHT**: snap cumulative `f64` shared edges once: `floor(cum_edge_f64 * scale_f64 + 0.5)`.
10. **Legacy `mod.rs`, files > 500 lines, or non-English Rust comments**: rejected by `kpui_bench --check-policy`. **RIGHT**: Rust 2024 `foo.rs + foo/sub.rs`, `<= 500` lines/file, `// @author kongweiguang` header, English-only Rust comments.

## 3. Seven Public Type Evolution Classes

1. **Fixed ABI Value** (`Slot(32B)`, `LayoutBox(32B)`, `BlockSummary(16B)`): `#[repr(C)]`, compile-time `size_of` + `align_of` assertions; wire protocols always use explicit little-endian encoding.
2. **Validated Mathematical Primitive** (`Px`, `DevicePx`, `DocPx`, `ScaleFactor`, `Rect`, `Color`, `LocalNodeKey`): value semantics, reject `NaN`/`Inf`.
3. **Evolving Configuration** (`WindowConfig`, `TestConfig`, `Budget`, `ThemeTokens`, `LayoutStyle`, `PaintStyle`, `CapabilityPolicy`): private fields, `new()`/`default()`, `with_*` builders, `C-GETTER`, `#[non_exhaustive]` where growing.
4. **Immutable Output Snapshot** (`FramePlan`, `ParagraphLayout`, `ResolvedStyle`, `ImeTargetSnapshot`, `Diagnostic`): private fields, read-only accessors, `#[non_exhaustive]` on growing enums.
5. **Opaque Runtime Handle** (`ScopeId`, `NodeId`, `RouteId`, `RowKey`, `StyleId`, `BoundAction`, `ResourceLease`): private wrapped integers; `ResourceLease` / `SurfaceLease` are non-`Clone`.
6. **Open Extension Interface**: the 8 trait families and their private-field context parameters.
7. **Internal Detail**: `pub(crate)` or private (`unreachable_pub = "warn"`).

## 4. Dependency Blacklist & `unsafe` Allowlist

- **Forbidden in core/component crates**: `serde`, `serde_json`, `tokio`, `futures`, `anyhow`, `thiserror`, `tracing`, `log`, `parking_lot`, `once_cell`, `smallvec`, `arc-swap`, `taffy`, `stylo`, `accesskit`, `winit`, `wgpu`, `naga`, `ash`, `glutin`, `softbuffer`, `icu_*`, `cosmic-text`, `font-kit`.
- **Allowed native deps**: finely scoped `windows-sys` in Windows FFI crates; `harfrust`/`skrifa` only inside optional `kpui_text_portable`.
- **Default `#![deny(unsafe_code)]`** with `unsafe_op_in_unsafe_fn = "forbid"` and `undocumented_unsafe_blocks = "deny"` (`// SAFETY:` required on every block).
- **Only 7 approved `unsafe` categories (8 paths)**:
  - Crate-level `src/**`: `kpui_platform_windows`, `kpui_hal_d3d11`, `kpui_text_windows`, `kpui_shader_build`.
  - Exact single files: `kpui_renderer_cpu/src/kernel_simd.rs`, `tools/kpui_bench/src/alloc_probe.rs`, `kode_buffer/src/buffer/mmap_win32.rs`, `kode_terminal/src/conpty_win32.rs`.

## 5. `kpui_bench` CLI & Key Performance Budgets

| Command | Purpose |
| --- | --- |
| `cargo run -p kpui_bench -- --self-test` | Verifies `CountingAllocator`, quantile math, and negative budget checks |
| `cargo run -p kpui_bench -- --check-policy` | Enforces `<= 500` lines, zero `mod.rs`, `@author`, English Rust comments, `unsafe` paths, empty family `[features]`, lockfile dependency blacklist, and MSRV inheritance |
| `cargo run -p kpui_bench -- --binary <exe> --max-bytes <N>` | Measures stripped PE `.exe` size and `.text`/`.rdata`/`.pdata` sections |
| `cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json` | Runs full gate with reproducible metadata JSON |
| `cargo run -p kpui_bench --features kpui/cpu,kpui/text-portable,kpui/kit,kpui/dock,kpui/data,kpui/canvas,kpui/ext,kpui/diagnostics,kpui/inspect -- --verify-markdown ../kpui-docs/docs` | Audits 32 bilingual docs routes, Agent Skill bundle (`SKILL.md` + `references/`), stale strings, and `rustdoc --test` compilation |

Target budgets:
- Stripped Windows GPU binary (`stress_10k_240hz.exe`): `<= 2.5 MB` (`2,500,000 B`)
- 10,000-node total framework heap: `<= 3.00 MiB` (`1.50 MiB` structural + `768 KiB` text cache + `768 KiB` scratch including `256 KiB` transient text ledger)
- Warm per-frame allocation (single signal/selection next to 10k nodes): `0 B`
- Idle wakeups over 5s: `0`
- 1M-row virtual list initial compact leaf summary: `62,512 B` (`~61.05 KiB`); full dynamic worst-case structural allocation `<= 264 KiB`
