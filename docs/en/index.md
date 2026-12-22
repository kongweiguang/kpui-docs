---
layout: home
hero:
  name: KPUI
  text: Ultra-Fast, 2.5 MB Agent-First Native Rust UI Framework
  tagline: "Zero human-sugar tax, zero wgpu/ICU bloat: monomorphic 32B paged slot tables, Direct3D 11 AOT shaders, 61 KiB million-row virtualization, and zero-screenshot causal geometric linting."
  image:
    src: /kpui-icon.svg
    alt: KPUI icon
  actions:
    - theme: brand
      text: Quickstart
      link: /en/guide/quickstart
    - theme: alt
      text: Architecture
      link: /en/guide/what-is-kpui
    - theme: alt
      text: AI Agent Guide
      link: /en/guide/ai-skill
    - theme: alt
      text: GitHub
      link: https://github.com/kongweiguang/kpui
features:
  - icon: ⚡
    title: Work Proportional to Visual Delta
    details: 64 KiB paged SlotPagePool + LayoutDeps(u16) geometric firewalls + retained RenderChunks keep 240Hz animations at 0 steady allocations beside 10,000 static nodes.
  - icon: 📦
    title: Windows GPU Binaries <= 2.5 MB
    details: Zero wgpu, naga, winit, tokio, serde, or bundled ICU blobs in core. Build-time AOT .cso shaders meet OS-resident DirectWrite typography.
  - icon: 🤖
    title: 100% Agent-First Monomorphic Core
    details: Zero 'a lifetime viruses, zero deep generic return trees, zero per-row Box<dyn Fn> closures, and 7-phase PhaseGuard protection against RefCell panics.
  - icon: 📐
    title: 61 KiB Index for 1,000,000 Rows
    details: 256-row sparse prefix-sum blocks + DocPx(f64) viewport-local projection + retained command replay sustain subpixel precision at 32M pixels.
  - icon: 🧩
    title: Strict SOLID / Open-Closed Seams
    details: Closed kernel paired with eight open trait seams (ComponentDriver, LayoutAlgorithm, CanvasPainter, RenderPass, and 9-gate SpecChunk plugins).
  - icon: 🔍
    title: Zero-Screenshot Geo Linter (KUI001-015)
    details: Deterministic TestHost, Incremental == FullRebuild verification, and #[track_caller] causal diagnostics pinpoint clipped text and 0-area hitboxes in ms.
---

<!-- @author kongweiguang -->

## Start from Your Goal

| Goal | Recommended Entry |
| --- | --- |
| Understand KPUI's design principles and `<= 2.5 MB` architecture | [Architecture & Philosophy](/en/guide/what-is-kpui) |
| Build your first lifetime-free KPUI window and `Slot` in 5 minutes | [Quickstart](/en/guide/quickstart) |
| Prompt Claude Code / Codex / Antigravity for first-try compile & self-verification | [AI Agent Authoring Guide](/en/guide/ai-skill) |
| Dive into 32B integer `Slot`s, 4 orthogonal 64-bit IDs, and `PhaseGuard` | [Paged Slots & Phase-Guarded State](/en/core/slot-and-state) |
| Explore the 5-pass constraint solver and 61 KiB million-row virtualization | [5-Pass Layout & 61KB Virtualization](/en/core/layout-and-virtualization) |
| Extend KPUI with editors, terminals, AOT shaders, or sandboxed plugins | [Eight Open Seams & SOLID Patterns](/en/extensions/overview) |
| Write deterministic headless tests with `TestHost` and `KUI001–KUI015` | [Deterministic TestHost & Geo Linter](/en/reference/testing-and-linter) |
