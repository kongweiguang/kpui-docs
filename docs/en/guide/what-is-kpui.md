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

## 4. Frequently Asked Questions (FAQ) {#faq}

### 4.1 Is KPUI CPU-only (CPUI) or GPU-only (GPUI)? How does it differ from other Rust UI frameworks?

KPUI is neither CPU-only (`CPUI`) nor GPU-only (`GPUI`), and is not forked from either. It is an independently designed **GPU-first + built-in CPU dual-backend** framework where the kernel, layout solver, and scene planner emit a single hardware-agnostic `FramePlan` consumed through the `RenderBackend` contract (see [Retained Scene, D3D11 AOT & CPU](/en/core/scene-and-rendering)):

- **GPU backend (`kpui_hal_d3d11`, desktop default)**: targets native Windows `Direct3D 11 + DirectComposition` with build-time AOT `.cso` shaders for high refresh rates and smooth resizing, plus a **WARP** software-adapter fast path planned for M5 (`WP-28`).
- **Built-in CPU backend (`kpui_renderer_cpu`)**: provides a 100% Safe Rust scalar reference rasterizer (`kernel_scalar.rs`, ground-truth pixel oracle), plus a `64×64` L1-Tile SIMD kernel (`kernel_simd.rs`, `AVX2 / NEON`) and Win32 DIB presentation bridge (`dib_surface.rs`) planned in M5 (`WP-29b`) for headless CI and GPU-less machines.

| Dimension | `GPUI` | `CPUI` | `Egui` | `Iced / Xilem` | **KPUI** |
| --- | --- | --- | --- | --- | --- |
| **Rendering** | GPU-only (D3D11 / Metal / Vulkan) | CPU-only | GPU-first (typically `wgpu`) | GPU (`wgpu` / tiny-skia) | **Native D3D11 GPU + 64×64 SIMD CPU dual backends** |
| **Update model** | Retained + entity/view tree | Immediate mode | Immediate mode (full-tree scan) | Elm / declarative generic tree | **Delta-proportional retained architecture** |
| **Size & deps** | Heavier | Light (~3 MB) | Medium (`wgpu` overhead) | Heavier (`wgpu` + generic bloat) | **Minimal**: zero `wgpu`/`naga`/`winit`/`tokio`/`serde`/`icu_*` in core; `<= 2.5 MB` target |
| **Ergonomics** | Heavy context & closure capture | Concise, but full rescans on big trees | Simple, weaker complex layout | Deep generics, slower compiles | **Monomorphic emit + phase guard**: zero `'a` viruses, zero deep generics, zero `RefCell` panics |
| **AI Agent testing** | General | General | General | Harder (type gymnastics) | **Agent-First**: deterministic headless harness, `KUI001–KUI025` causes, `kpui_mcp` |

### 4.2 What does "Win32" mean? Does Windows support x86 or ARM, 64-bit or 32-bit?

- **"Win32" does not mean 32-bit Windows**: it is Microsoft's long-standing name for the **native Windows C API** used by both 32-bit and 64-bit applications. KPUI calls Win32 / DWM / DirectComposition / IMM32 / UIA directly via `windows-sys` instead of `winit` to eliminate resize black borders, modal re-entrancy panics, IME candidate drift, and focus-stealing popups.
- **Bitness: 64-bit only (no 32-bit `i686` target)**: `GWLP_USERDATA` stores a full 64-bit integer `WindowId(u64)`, and all release and binary-size gates target 64-bit Windows (`x64`).
- **CPU architecture: `x86_64` primary, 64-bit `ARM64` (`aarch64`) natively compatible**: Windows `x64` is the primary development and acceptance target. Win32 and Direct3D 11 are native on Windows `ARM64`, `kernel_simd.rs` plans dual `x86_64 AVX2` and `aarch64 NEON` paths, and little-endian plugin wire formats are designed for both `x86_64` and `ARM64`.

### 4.3 How hard are macOS and Linux? Can they be developed from Windows? Are they planned?

- **Planned in M6 (`WP-32`)**: after M5 framework/docs acceptance and the M4 `kode` workbench, five isolated backend crates are scheduled — macOS (`kpui_platform_macos` AppKit + `kpui_hal_metal` `CAMetalLayer` + `kpui_text_macos` CoreText) and Linux (`kpui_platform_linux` Wayland `xdg-shell` + `kpui_hal_vulkan` Vulkan-lite).
- **Manageable effort**: over 80% of the stack (kernel, style, layout, virtualization, scene, widget families, and `kode` logic) is 100% platform-agnostic. Cross-platform differences — such as Wayland's lack of global screen coordinates via `PopupPlacementMode::CompositorPositioner` — are already modeled in `kpui_platform`. Zero-GPU `kpui_renderer_cpu` and `kpui_text_portable` also let new platforms bring up windows before adding Metal/Vulkan acceleration. Most remaining work is OS-native polish (IME, resize synchronization, Wayland compositor quirks).
- **Developing from Windows**:
  - **Linux**: can be built, run, and GUI-tested directly on Windows 11 through **WSL2 + WSLg** (native Wayland compositor built in), alongside GitHub Actions Linux CI.
  - **macOS**: Apple SDKs (AppKit / Metal / CoreText) exist only on macOS / Xcode. Automated builds and tests can run on GitHub Actions `macos-latest`, while real window resizing, Retina DPI, and CJK IME polish require a physical or cloud Mac.

### 4.4 How does KPUI control memory usage? How does it compare to CPUI?

KPUI tracks memory and binary footprint across nine orthogonal accounts (see [Binary Size, Heap & Bench CLI](/en/reference/binary-size-and-perf)):

- **M2 measured baseline (`WP-15`)**: `stress_10k_240hz.exe` measured **`2,270,727 B`** peak heap for 10,000 nodes (limit `3,145,728 B` = `3.00 MiB`), warm `alloc_count = 0`, and stripped PE **`260,096 B`**.
- **M3–M5 target acceptance budgets (comparable to or lower than CPUI's ~28 MB idle window)**: 10k-node framework heap `<= 3.00 MiB`; 1M-row dynamic B+Tree `VirtualIndex` `~61–68 KiB` initial / `<= 528 KiB` worst-case controller; `kode` (with GPU) `< 30 MB` empty private committed memory, `< 50 MB` with a 100k-line file, and `< 8 MB` delta for a 1 GB `mmap` file; pure CPU mode (no `d3d11.dll`) `< 1.0 MB` binary without GPU driver context overhead.
- **Five key techniques**: (1) 32-byte pure-integer `Slot` records with zero per-row `Box<dyn Fn>` closures; (2) flyweight `kpui_style::StyleTable` deduplication; (3) scope-owned `ScopePayloadBank` and dual-ledger bounded text cache preventing string-interner leaks; (4) `WS_EX_NOREDIRECTIONBITMAP` saving ~33 MB of DWM GDI redirection bitmap at 4K; and (5) opt-in pure CPU mode avoiding GPU driver memory altogether.

### 4.5 How do apps choose GPU vs CPU rendering — at build time or runtime?

**Both are supported.** `kpui_hal_d3d11` and `kpui_renderer_cpu` are independent optional Cargo features behind the same `RenderBackend` trait (see [Crate Matrix & Feature Flags](/en/reference/crates-and-features)), enabling three configurations:

1. **GPU-only at build time (default)**: `default = ["desktop", "gpu", "text-native", "kit"]` (`<= 2.5 MB` target), falling back to D3D11 WARP when no hardware GPU is present.
2. **CPU-only at build time (ultra-lightweight)**: disable default features and enable `cpu`, avoiding any `d3d11.dll` link (`< 1.0 MB` target):
   ```toml
   [dependencies]
   kpui = { git = "https://github.com/kongweiguang/kpui.git", default-features = false, features = ["desktop", "cpu", "text-native", "kit"] }
   ```
3. **Both compiled in (`gpu` + `cpu`)**: choose at startup or in settings, and smoothly fall back to WARP or CPU DIB if repeated non-blocking `DXGI_ERROR_DEVICE_REMOVED` recovery fails (planned M5 behavior).

### 4.6 How are the Kode workbench and plugin system designed?

- **`kode` editor workbench (`code/kode`, `GPL-3.0-or-later`, starts in M4)**: built strictly as an external consumer of KPUI's public extension families across 7 packages — `kode_buffer` (64-bit `ByteOffset(u64)`, `32 MiB` PieceTable vs paged read-only `mmap` threshold, atomic `FlushFileBuffers + ReplaceFileW` save and crash recovery), `kode_editor` (`0.1 ms` optimistic highlight span shifting + background stateful incremental lexer), `kode_core` (cancellable bounded streaming search), `kode_terminal` (dedicated ConPTY worker + 16B `TermCell` immutable snapshots), `kode_git` (dual-revision hunk-validated side-by-side Diff), `kode_preview` (zero-WebView Markdown, RFC-4180 multi-line CSV, and bounded image preview), and `apps/kode` (`kpui_dock::DockTree` live `ScopeId` transfer across splits without remounting). Target budgets: `< 100 ms` cold start, `< 30 MB` empty private memory, and `<= 3.5 MB` stripped `kode.exe`.
- **Plugin sandbox (wire contract frozen in `kpui_ext`; live host planned in M6 `WP-31`)**: intentionally avoids unstable in-process `.dll/.so` loading and heavy WebViews. Isolated IPC subprocesses (Windows Job Object + restricted token / AppContainer) or Wasm sandboxes (linear memory limit + Fuel metering) connect via open `PluginTransport`, sending cross-language little-endian `SpecChunk v1` full snapshots (`40B` header + `N×32B` nodes + `A×16B` actions + UTF-8 pool; max `4,096` nodes; `< 35 us` host validation target). Every frame must pass the non-bypassable 10-gate `validate_spec_chunk` check and `CapabilityPolicy`. On crash, malformed frame, or heartbeat timeout (`> 3 s`), the host retains the last valid panel snapshot with one-click safe restart and zero impact on host documents. See [SpecChunk v1 Plugin Sandbox](/en/extensions/plugin-sandbox).

Next, jump to [Quickstart](/en/guide/quickstart) and [Mental Model: Identity & Phases](/en/guide/mental-model).
