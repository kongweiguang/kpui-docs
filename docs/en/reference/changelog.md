<!-- @author kongweiguang -->
# Changelog & Semantic Versioning

KPUI follows Cargo's `0.minor.patch` Semantic Versioning compatibility contract:

- **Patch releases (`0.1.x -> 0.1.y`)**: Strictly backwards-compatible bug fixes, internal optimizations, documentation updates, and additive extensions on `#[non_exhaustive]` types or Seam Builders.
- **Minor releases (`0.1.x -> 0.2.0`)**: May evolve public contracts when accompanied by explicit mechanical migration notes in this changelog.
- **Cross-Repository Revision Pinning**: At each baseline and milestone acceptance, `kpui-docs` (CI, `llms.txt`, and dependency guides) and the downstream `kode` workbench pin the exact verified compatible `kpui` Git commit SHA.

## v0.1.0-alpha (Wave-0 Contract Freeze Baseline Revision v3 — Current)

> **Pinned Compatibility Revision**: `compatible_kpui_rev = e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307`. Until `M1–M3 / M5` runtime acceptance completes, workspace crates set `publish = false`; consume `kpui` via `git = "https://github.com/kongweiguang/kpui.git", rev = "e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307"` or a sibling `path` dependency.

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

| Milestone | Scope | Status |
| --- | --- | --- |
| **`Wave-0 / M0` Contract Freeze** | 27-package acyclic graph, frozen 8 extension seams & ABI records, policy & `rustdoc --test` docs gates | Active Baseline (`v0.1.0-alpha`) |
| **`M1` Kernel & Transactions** | `SlotPagePool`, `ScopePayloadBank`, `ReconcileKey` arena, `StoreState` transactional stores, typed `ComponentDriver` | Implementation Target |
| **`M2` Layout, Text & D3D11** | Piecewise-linear 5-pass solver, `ParagraphLayout` dual backends, Win32+DComp, D3D11 AOT, `WP-29a` scalar reference & `WP-07b` `TestHost` | Planned Target |
| **`M3` IME, Virtualization & Kit** | `TextSession` CJK IME, inline-directory B+Tree `VirtualIndex`, `kpui_base`, `kpui_kit`, 3 zero-feature families, Windows UIA | Planned Target |
| **`M5` SIMD CPU / WARP / Acceptance** | `WP-29b` `64x64` SIMD CPU backend, WARP occlusion fast-path, `kpui_inspect` / `kpui_mcp`, `WP-15` `stress_10k_240hz` & 32-page acceptance | Planned Target |
| **`M4` Kode Workbench** | Standalone `kongweiguang/kode` high-performance editor workbench built 100% through KPUI open seams | After `M5` Framework Acceptance |
| **`M6` Plugins & Cross-OS** | `SpecChunk` v1 out-of-process / Wasm plugin host plus native macOS Metal and Linux Wayland backends | Future Target |
