---
layout: home
hero:
  name: KPUI
  text: Ultra-Fast, 2.5 MB Agent-First Native Rust UI Framework
  tagline: "Zero human-sugar tax, zero wgpu/ICU bloat: monomorphic 32B paged slot tables, Direct3D 11 AOT shaders, dynamic B+Tree million-row virtualization, and zero-screenshot causal linting."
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
    details: 64 KiB paged SlotPagePool + ScopePayloadBank + LayoutDeps firewalls + retained RenderChunks keep 240Hz animations at 0 steady allocations and p95 <= 1.15 ms beside 10,000 static nodes.
  - icon: 📦
    title: Windows GPU Binaries <= 2.5 MB
    details: Zero wgpu, naga, winit, tokio, serde, or bundled ICU blobs in core. Build-time AOT .cso HLSL shaders meet OS-resident DirectWrite typography.
  - icon: 🤖
    title: 100% Agent-First Monomorphic Core
    details: Zero 'a lifetime viruses, zero deep generic return trees, zero per-row Box<dyn Fn> closures, and an Idle + 7-phase scheduler eliminating RefCell borrow panics.
  - icon: 📐
    title: ~61 KiB Leaf Summaries for 1,000,000 Rows
    details: Inline-directory B+Tree VirtualIndex (62,512 B leaf summaries / 64,544 B complete initial tree) + DocPx(f64) projection + cumulative f64 shared-edge DPI snapping past 30M pixels.
  - icon: 🧩
    title: Strict SOLID & 8 Extension Families
    details: Closed kernel paired with eight open extension families (ComponentDriver, LayoutAlgorithm, CanvasPainter, RenderPass, PluginTransport + host validate_spec_chunk).
  - icon: 🔍
    title: Causal Linter (KUI001-025) & 3 Oracles
    details: Headless TestHost, three independent KUI015 Equivalence Oracles, and #[track_caller] structured causes pinpoint clipped ink and stale caches in milliseconds.
---

<!-- @author kongweiguang -->

::: info Current Project Status: `Wave-0` Contract Freeze Baseline (`v0.1.0-alpha`) vs `M1–M6` Roadmap
`kpui` is currently at the **`Wave-0` Contract & Guardrail Baseline** (pinned compatible revision `e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307`: 27-package acyclic workspace, fixed-size ABI records, Tier-1 `kpui_style`, checked generational handles, and `kpui_bench` verifiers compile today via pinned Git `rev` or sibling `path` dependencies while `publish = false`). Full runtime execution advances sequentially through **`M1` (Kernel & Transactions) → `M2` (Layout, Typography, D3D11, `WP-29a` Scalar Reference & `WP-07b` TestHost) → `M3` (IME, Virtualization & Widget Families) → `M5` (`WP-29b` SIMD CPU, WARP, MCP & Framework Acceptance)** prior to the standalone [Kode Workbench](https://github.com/kongweiguang/kode) (`M4`).
:::

## Navigate All 16 Core Chapters

| Your Goal | Recommended Entry |
| --- | --- |
| Understand KPUI's design principles, 240Hz delta discipline, and `<= 2.5 MB` budget | [Architecture & Philosophy](/en/guide/what-is-kpui) |
| Configure Git / sibling dependencies and run `cargo run -p hello_counter` with zero unwraps | [Quickstart](/en/guide/quickstart) |
| Master `NodeId != Slot`, `ReconcileKey`, `ScopePayloadBank`, `Idle` + 7 phases, and `DirtyFlags` | [Mental Model: Identity & Phases](/en/guide/mental-model) |
| Configure Claude Code / Codex / Antigravity for first-try compile & headless verification | [AI Agent Authoring Guide](/en/guide/ai-skill) |
| Dive into 32B pure-integer `Slot`s, `ActionBinding { route: RouteId }`, and `u32::MAX` retirement | [Paged Slots & Phase-Guarded State](/en/core/slot-and-state) |
| Explore the 5-pass solver, shared-edge DPI snapping, and dynamic B+Tree `VirtualIndex` | [5-Pass Layout & Dynamic Virtualization](/en/core/layout-and-virtualization) |
| Learn `Arc<ParagraphLayout>` SSOT, `GlyphCacheId`, and CJK IME selection preservation | [Dual-Profile Text & CJK IME](/en/core/text-and-ime) |
| Inspect logical `RetainedGlyph` page pinning, `RenderOp` barriers, and DComp presentation | [Retained Scene, D3D11 AOT & CPU](/en/core/scene-and-rendering) |
| Explore the 8 Open Extension Families, Tier-1 `kpui_style`, AOT shaders, and 40B `SpecChunk` v1 | [8 Extension Families](/en/extensions/overview) · [Style, Base & Kit](/en/extensions/headless-base-and-kit) · [Canvas & Shaders](/en/extensions/custom-canvas-and-shaders) · [Plugin Sandbox](/en/extensions/plugin-sandbox) |
| Reference `KUI001–KUI025`, the 3 `KUI015` Oracles, heap buckets, `kpui_bench`, and all 27 packages | [TestHost & Linter](/en/reference/testing-and-linter) · [Binary Size & Bench CLI](/en/reference/binary-size-and-perf) · [Crates & Features](/en/reference/crates-and-features) · [Changelog](/en/reference/changelog) |
