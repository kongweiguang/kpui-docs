<!-- @author kongweiguang -->
# Changelog & Semantic Versioning

KPUI follows Cargo's `0.minor.patch` Semantic Versioning compatibility contract:

- **Patch releases (`0.1.x -> 0.1.y`)**: Strictly backwards-compatible bug fixes, internal optimizations, documentation updates, and additive extensions on `#[non_exhaustive]` types or Seam Builders.
- **Minor releases (`0.1.x -> 0.2.0`)**: May evolve public contracts when accompanied by explicit mechanical migration notes in this changelog.
- **Cross-Repository Revision Pinning**: At each baseline and milestone acceptance, `kpui-docs` (CI, `llms.txt`, and dependency guides) and the downstream `kode` workbench pin the exact verified compatible `kpui` Git commit SHA.

## v0.1.0-alpha — M2 / WP-15 Baseline (Active, Revision `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`)

> **Compatible revision**: `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`. M1 and M2 are implemented. Full three-oracle `WP-07b`, M3, M5, M4, and M6 remain planned in their specified order.

### Wave 1–7 Delivery Summary

| Waves | Delivered baseline |
| --- | --- |
| 1–2 | Core types, shared styles, benchmark policy tooling, and the M1 slot/state foundations (`SlotPagePool`, `ScopePayloadBank`, `StoreState`, `PhaseGuard`). |
| 3–4 | Parent-local runtime reconciliation, five-pass layout, `DirectWrite` / `PinnedPortable` `Arc<ParagraphLayout>`, and `WP-07a` `TestHost` with Oracle 1. |
| 5–6 | Win32 + DirectComposition host, D3D11 AOT `.cso` backend, and `WP-29a` `kernel_scalar` reference rasterizer. |
| 7 | Shared `AppRuntime`, `ThemeTokens`, `hello_counter`, `stress_10k_240hz`, and the measured PE / heap / allocation / latency gates in `WP-15`. |

### Verified WP-15 Gates

- **Workspace inventory**: 28 packages = 24 library crates + 2 CLI tools + 2 examples (`hello_counter`, `stress_10k_240hz`).
- **Static stripped PE** (`stress_10k_240hz.exe`, `--profile dist-size --locked`, `desktop,gpu,text-native,kit`): `file_bytes = 260,096 B` (`<= 2,500,000 B`), `.text = 204,800 B`, `.rdata = 46,080 B`, `.pdata = 6,656 B`, `.data = 672 B`.
- **Dynamic `kpui_bench --release --gate --scenario stress_10k_240hz --json`**: `total_heap_bytes = 2,270,727 B` (`<= 3,145,728 B`) = `structural_bytes = 1,550,468 B` (`<= 1,572,864 B`) + `text_cache = 0 B` (`<= 786,432 B`) + `scratch_bytes / peak_staging_bytes = 720,259 B` (`<= 786,432 B`). `alloc_count = 0`, `steady_alloc_bytes = 0`.
- **Latency**: `warmup_frames = 60`, `sample_count = 1000`, `p50 = 0.1 us`, `p95 = 0.2 us` (`<= 1,150 us`), `p99 = 0.2 us`, `p99_9 = 0.3 us`.
- **Policy / self-test**: `rs_files = 294`, `max_rs_lines = 497`, `manifests = 29`, `family_manifests = 3`, `warmed_emit_alloc_bytes = 0`.
- **AOT SM5.0 HLSL** (`kpui_hal_d3d11`): 4 core pipelines; 9 stripped `.cso` blobs total `10,680 B` (`< 60 KB`).

## v0.1.0-alpha (Wave-0 Contract Freeze Baseline Revision v3 — Historical Baseline, Superseded by M2)

> **Historical baseline note**: Wave 0 records the 27-package topology, fixed-size ABI, and static policy gates. Use the M2 `compatible_kpui_rev` at the top of this changelog for current installation and CI compatibility.

### Hardened Architectural Contracts (Revision v3)

1. **27-Package Cargo-Exact Acyclic Graph, `kpui_scene::FramePlan` & Tier-1 `kpui_style`**:
   - Reconciled all dependency edges 1:1 with `Cargo.toml` across **24 library crates + 2 external CLI tools (`kpui_bench`, `kpui_mcp`) + 1 workspace example (`hello_counter`)**, placing logical `FramePlan` canonically in `kpui_scene` for unidirectional consumption by `kpui_render`.
2. **`StoreState` Transactional Rollback, Reconciliation & Scoped Payloads**:
   - Required `StoreState` checkpoint/rollback across `Registry::domain` stores and `ComponentDriver::State`, freezing the complete 7-hook `ComponentDriver` lifecycle (`mount / on_props_changed / update / emit / paint_scene / ime_cursor_area / unmount`) and `(DomainId, TopicId)` domain-qualified topic invalidation;
   - Hardened `RowKey(NonZeroU64)`, parent-local `ReconcileKey` (`KUI001`), permanent slot retirement at `u32::MAX`, independent-generation `RouteId`, and `ScopePayloadBank` backing-content `ChunkDiff`.
3. **Layout, Virtualization, Typography & Linear GPU Leases**:
   - Adopted the piecewise-linear breakpoint water-filling solver (`[min=40, max=10, free] -> [45, 10, 45]`), cumulative `f64` `ScaleFactor::snap_partition_edges` (`floor(v + 0.5)` eliminating the `0.7 + 0.5` at `1.25x` decimal seam), and the inline-directory B+Tree `VirtualIndex` (`62,512 B` leaf summaries + internal directory = **`64,544 B (~63.0 KiB)` complete initial 1M-row tree**, `240`-page override pool `255,360 B < 256 KiB`, balanced `257 -> [129, 128]` tail leaves, post-removal `RowChange::Move`);
   - Standardized `TextBackend: Debug + Send + Sync + 'static` (`supports_background_shaping`), `ParagraphLayout::build_checked`, **`Q6` (`1/64 px`)** glyph raster precision, and `TextSession` CJK IME selection recovery;
   - Enforced **non-`Clone` linear `ResourceLease`** ownership with immediate per-page atlas pinning, `CanvasPainter -> Result<(), CanvasError>`, and `ExternalSurface -> Result<SurfaceLease, SurfaceError>`.
4. **Complete `SpecChunk` v1 Wire Schema, 3.00 MiB Heap Reconciliation & `rustdoc --test` CI**:
   - Froze `40B SpecChunkHeader + 32B SpecNodeRecordV1 + 16B SpecActionRecordV1 + UTF-8 string pool` with exact frame-length enforcement `40 + node_count * 32 + action_count * 16 + string_bytes == frame.len()`;
   - Reconciled the 10k-node framework heap budget to `1,572,864 B (1.50 MiB)` structural heap + `786,432 B (768 KiB)` default text cache (resident + `Arc`-pinned) + `786,432 B (768 KiB)` transient/page headroom = **`3,145,728 B (3.00 MiB)`**;
   - Scheduled `WP-29a` (`kernel_scalar`) ahead of `WP-07b` (3 `KUI015` Oracles) and `WP-29b` (SIMD/DIB), aligned `KUI001–KUI025` severities 1:1, and upgraded CI to check all 32 exported HTML routes and compile unmarked Rust snippets via `rustdoc --test`.

## Milestone Roadmap

| **`Wave-0 / M0` Contract Freeze** | 27-package acyclic graph, frozen 8 extension seams & ABI records, policy & `rustdoc --test` docs gates | Historical baseline (superseded by M2) |
| **`M1` Kernel & Transactions** | `SlotPagePool`, `ScopePayloadBank`, `ReconcileKey` reconciliation, `StoreState` multi-domain transactions, and `ComponentDriver` | Implemented |
| **`M2` Layout, Text & D3D11** | Five-pass layout, dual `Arc<ParagraphLayout>` backends, Win32 + DComp, D3D11 AOT, `WP-29a` scalar reference, `WP-07a` `TestHost` + Oracle 1, `WP-15` examples and measured gates | Active implemented baseline |
| **`M3` IME, Virtualization & Kit** | `TextSession` CJK IME, inline-directory B+Tree `VirtualIndex`, `kpui_base`, `kpui_kit`, 3 zero-feature families, Windows UIA | Planned |
| **`M5` SIMD CPU / WARP / Acceptance** | `WP-29b` `64x64` SIMD CPU backend, WARP occlusion fast path, `kpui_inspect` / `kpui_mcp`, and framework acceptance | Planned |
| **`M4` Kode Workbench** | Standalone `kongweiguang/kode` high-performance editor workbench built through public KPUI seams | Starts after M5 framework acceptance |
| **`M6` Plugins & Cross-OS** | `SpecChunk` v1 out-of-process / Wasm plugin host plus native macOS Metal and Linux Wayland backends | Planned |
