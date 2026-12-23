<!-- @author kongweiguang -->
# Architecture & Philosophy

KPUI distills architectural lessons from 12 Rust UI toolkits (`GPUI`, `GPUI Fast`, `GPUI Kit`, `CPUI`, `Makepad`, `Slint`, `Xilem`, `Floem`, `Iced`, `Blitz`, `Ribir`, `Egui`) alongside C `Clay`, Jetpack Compose `SlotTable`, and Flutter `Impeller`.

## 1. First Principle: Zero Abstraction Tax & Delta-Proportional Work

What makes a complex desktop tool—an IDE workbench, high-frequency terminal, or diagnostic studio—feel effortlessly responsive is not peak triangle throughput in a synthetic microbenchmark, but a strict scaling invariant:

**The total CPU and GPU work triggered by a localized domain state transition must scale strictly with its actual visual and semantic impact on screen—never with total window node count.**

Conventional Rust GUI architectures hit three recurring walls:
1. **Full-Tree Immediate Rescans** (`Egui` / `CPUI`): Re-evaluating the entire window tree every frame causes frontend emission and layout latency to grow linearly with total UI complexity.
2. **Monomorphization & Dependency Bloat** (`Xilem` / `Iced` / `GPUI`): Deeply nested generic view return types inflate compile times and `.text` sections, while bundling `wgpu + naga + icu_*` pushes an empty window binary to 20–50 MB.
3. **Dynamic Borrow & Re-Entrancy Panics** (`Floem` / `GPUI`): Webs of `Rc<RefCell<...>>` or dynamic entity leases panic whenever synchronous Win32 modal resize loops or IME requests re-enter `WndProc` mid-frame.

## 2. Five Structural Pillars of KPUI

```mermaid
flowchart LR
    State["Transactional Stores & Tx"] --> Slot["SlotPagePool (32B Slot + ScopePayloadBank)"]
    Slot --> Rec["Parent-Local ReconcileKey -> Live NodeId"]
    Rec --> Layout["5-Pass Constraint Solver + Dynamic B+Tree VirtualIndex"]
    Layout --> Scene["Retained RenderChunk + RenderOp Barrier Batcher"]
    Scene --> HAL["Direct3D 11 AOT (.cso) / 64x64 L1-Tile SIMD CPU"]
```

1. **Agent-First Monomorphic Slot Tables (`SlotPagePool` + `ScopePayloadBank`)**:
   - Eliminates procedural view macros, `'a` lifetime contagion, and per-row `Box<dyn Fn>` closures.
   - Each mounted `ScopeId` owns a contiguous slice of 32-byte pure-integer `Slot`s inside `64 KiB` pages paired with a scope-owned `ScopePayloadBank`, reconciled into persistent generational `NodeId`s via `ReconcileKey { scope, parent, key }` with zero cross-subtree splice shifting.
2. **Zero-Dependency Tier-1 Shared Style Layer (`kpui_style`)**:
   - Houses flyweight `StyleTable` interning, `Palette` revisions, and `ColorVal` tokens directly above `kpui_types`, preventing layout-to-kit dependency cycles while enabling O(1) paint-only theme swaps.
3. **Thin Native HAL, Build-Time AOT Shaders & Compositing Barriers**:
   - Following Flutter `Impeller`, `kpui_shader_build` compiles and strips core HLSL pipelines offline into `< 60 KB` `.cso` bytecode driving `Direct3D 11 + DirectComposition` (`WS_EX_NOREDIRECTIONBITMAP` + `FLIP_SEQUENTIAL`), paired with explicit `RenderOp` barriers, fence-pinned `ResourceLease`s, and a standalone `64x64` (`16 KiB` L1-resident) SIMD CPU rasterizer.
4. **Zero-Blob Dual-Profile Typography & `Arc<ParagraphLayout>` SSOT**:
   - Desktop releases use OS-resident `DirectWrite` (**0 KB** bundled dictionaries or fonts), while headless CI runs deterministic `PinnedPortable` (`HarfRust + Skrifa`).
   - Measurement, line wrapping, glyph placement, bidi caret affinity hit-testing, IME candidate placement, and `KUI004` clipping lints share **one immutable `Arc<ParagraphLayout>`** (with `ParagraphMetrics` as its derived measurement summary), separating `advance_bounds` from overhang-safe `ink_bounds`.
5. **Open-Closed Extension Families & Zero-Screenshot Causal Verification (`KUI001–KUI025`)**:
   - Core crates remain closed while exposing eight open extension families, verified in headless `TestHost` through `KUI001–KUI025` structured `causes` diagnostics and the three independent `KUI015` Equivalence Oracles.

## 3. Three-Repository Ecosystem & Implementation Status

> **Current M2 implemented baseline**: `M1 + M2` are implemented and pinned to `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`. The workspace has **28 packages** (24 library crates + 2 standalone external CLI tools + 2 example packages: `hello_counter` and `stress_10k_240hz`). Full `WP-07b` three-oracle verification, M3, and M5 work remain on the roadmap.

| WP-15 Measured Gate | Exact Result |
| --- | --- |
| `stress_10k_240hz.exe` stripped PE | `260,096 B` (limit `2,500,000 B`); `.text 204,800 B`, `.rdata 46,080 B`, `.pdata 6,656 B`, `.data 672 B` |
| 10k-node peak heap | `2,270,727 B` (limit `3,145,728 B`) = structural `1,550,468 B` + text cache `0 B` + peak staging `720,259 B` |
| Warm allocation | `alloc_count = 0`, `steady_alloc_bytes = 0`; `60` warmup frames and `1,000` sampled frames |
| Frame latency | `p50 = 0.1 us`, `p95 = 0.2 us`, `p99 = 0.2 us`, `p99.9 = 0.3 us` (`p95` limit `<= 1,150 us`) |

| Repository | Responsibility | Current Engineering Status |
| --- | --- | --- |
| [`kongweiguang/kpui`](https://github.com/kongweiguang/kpui) | Pure native Rust UI framework (**28 packages: 24 libraries + 2 external CLI tools + 2 examples**; zero editor coupling) | **M2 implemented** at the pinned revision above; `WP-07b` full three-oracle verification, M3 (IME / virtualization / widget families), and M5 (SIMD CPU / WARP / MCP) remain planned |
| [`kongweiguang/kpui-docs`](https://github.com/kongweiguang/kpui-docs) | Official bilingual VitePress documentation (16 × 2 routes) and `/llms.txt` AI reference | Synced and verified with each `kpui` milestone |
| [`kongweiguang/kode`](https://github.com/kongweiguang/kode) | Lightweight open-source code editor and ConPTY workbench built on public `kpui` seams | Starts after M5 framework and docs acceptance (M4) |

Next, jump to [Quickstart](/en/guide/quickstart) and [Mental Model: Identity & Phases](/en/guide/mental-model).
