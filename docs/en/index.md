---
layout: home
hero:
  name: KPUI
  text: Ultra-Fast, 2.5 MB Agent-First Native Rust UI Framework
  tagline: "M2 measurements deliver 32B paged slots, five-pass layout, DirectWrite / PinnedPortable typography, and Direct3D 11 AOT; million-row B+Tree virtualization remains an M3 target."
  image:
    src: /kpui-icon.svg
    alt: KPUI icon
  actions:
    - theme: brand
      text: Quickstart
      link: /en/guide/quickstart
    - theme: alt
      text: Mental Model
      link: /en/guide/mental-model
    - theme: alt
      text: AI Agent Guide
      link: /en/guide/ai-skill
    - theme: alt
      text: GitHub
      link: https://github.com/kongweiguang/kpui
features:
  - icon: ⚡
    title: Work Proportional to Visual Delta
    details: "`SlotPagePool` + `ScopePayloadBank` + `AppRuntime` measured 0 warm allocations in the WP-15 fixture; `p95 = 0.2 us` beside 10,000 nodes."
  - icon: 📦
    title: Windows GPU Binaries <= 2.5 MB
    details: "M2 `stress_10k_240hz.exe` stripped PE measured 260,096 B (2,500,000 B limit); core excludes wgpu, naga, winit, tokio, serde, and bundled ICU dictionaries."
  - icon: 🤖
    title: 100% Agent-First Monomorphic Core
    details: Zero 'a lifetime viruses, zero deep generic return trees, zero per-row Box<dyn Fn> closures, and an Idle + 7-phase scheduler eliminating RefCell borrow panics.
  - icon: 📐
    title: "Planned for M3: Dynamic Million-Row B+Tree Virtualization"
    details: "The planned `VirtualIndex` uses an inline-directory B+Tree (64,544 B initial 1M-row tree budget); M2 implements five-pass layout and cumulative f64 shared-edge snapping."
  - icon: 🧩
    title: Strict SOLID & 8 Extension Families
    details: Closed kernel paired with eight open extension families (ComponentDriver, LayoutAlgorithm, CanvasPainter, RenderPass, PluginTransport + host validate_spec_chunk).
  - icon: 🔍
    title: TestHost Oracle 1 Implemented; Three Oracles Planned
    details: "`WP-07a` provides `TestHost` and KUI015 Oracle 1; full three-oracle `WP-07b` acceptance remains pending."
---

<!-- @author kongweiguang -->

::: info Current Project Status: M2 Implemented Baseline (`v0.1.0-alpha`) & Roadmap
`M1 + M2` are implemented at compatible revision `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`. The workspace has **28 packages** (24 libraries + 2 tools + `hello_counter` / `stress_10k_240hz`). WP-15 measured `stress_10k_240hz.exe` at `260,096 B`, peak heap at `2,270,727 B`, warm `alloc_count = 0`, and `p95 = 0.2 us`. Full three-oracle `WP-07b`, M3 (IME / B+Tree / widget families), and M5 (SIMD CPU / WARP / MCP) remain planned; M4 Kode starts after M5 acceptance.
:::

## Navigate All 16 Core Chapters

| Your Goal | Recommended Entry |
| --- | --- |
| Understand KPUI's design principles, 240Hz delta discipline, and `<= 2.5 MB` budget | [Architecture & Philosophy](/en/guide/what-is-kpui) |
| Quick answers on CPU vs GPU, Win32 & 64-bit arch, macOS/Linux plan, memory, Kode & plugins | [FAQ](/en/guide/what-is-kpui#faq) |
| Configure Git / sibling dependencies and run `cargo run -p hello_counter` with zero unwraps | [Quickstart](/en/guide/quickstart) |
| Master `NodeId != Slot`, `ReconcileKey`, `ScopePayloadBank`, `Idle` + 7 phases, and `DirtyFlags` | [Mental Model: Identity & Phases](/en/guide/mental-model) |
| Configure Claude Code / Codex / Antigravity for first-try compile & headless verification | [AI Agent Authoring Guide](/en/guide/ai-skill) |
| Dive into 32B pure-integer `Slot`s, `ActionBinding { route: RouteId }`, and `u32::MAX` retirement | [Paged Slots & Phase-Guarded State](/en/core/slot-and-state) |
| Explore the 5-pass solver, shared-edge DPI snapping, and dynamic B+Tree `VirtualIndex` | [5-Pass Layout & Dynamic Virtualization](/en/core/layout-and-virtualization) |
| Learn `Arc<ParagraphLayout>` SSOT, `GlyphCacheId`, and CJK IME selection preservation | [Dual-Profile Text & CJK IME](/en/core/text-and-ime) |
| Inspect logical `RetainedGlyph` page pinning, `RenderOp` barriers, and DComp presentation | [Retained Scene, D3D11 AOT & CPU](/en/core/scene-and-rendering) |
| Explore the 8 Open Extension Families, Tier-1 `kpui_style`, AOT shaders, and 40B `SpecChunk` v1 | [8 Extension Families](/en/extensions/overview) · [Style, Base & Kit](/en/extensions/headless-base-and-kit) · [Canvas & Shaders](/en/extensions/custom-canvas-and-shaders) · [Plugin Sandbox](/en/extensions/plugin-sandbox) |
| Reference `KUI001–KUI025`, WP-07a Oracle 1, measured heap and PE gates, `kpui_bench`, and all 28 packages | [TestHost & Linter](/en/reference/testing-and-linter) · [Binary Size & Bench CLI](/en/reference/binary-size-and-perf) · [Crates & Features](/en/reference/crates-and-features) · [Changelog](/en/reference/changelog) |
