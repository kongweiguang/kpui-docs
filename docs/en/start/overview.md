<!-- @author kongweiguang -->
# What is KPUI

KPUI is a **native Rust UI framework** built for desktop software and AI-assisted development—combining high frame-rate responsiveness, a tiny binary footprint, and a clean, predictable programming model inside one kernel.

- **Dual GPU + CPU rendering backends**: Direct `Direct3D 11 + DirectComposition` on Windows by default, plus a built-in pure-CPU rasterizer for headless tests, GPU-less environments, and ultra-light tools.
- **Minimal dependencies and binary size**: No `wgpu`, `naga`, `winit`, `tokio`, `serde`, or bundled ICU dictionaries in the core. The stripped benchmark binary measures ~**260 KB**.
- **Work proportional to visual change**: Beside 10,000 nodes, warm interactions allocate `0` bytes with `p95 = 0.2 us`.
- **Monomorphic, lifetime-free UI code**: No `'a` lifetime viruses, no 20-level nested generic return types, and no per-row `Box<dyn Fn>` closures.
- **Built for AI coding agents**: Ships an installable [KPUI Agent Skill](/en/start/ai-workflow/) (`SKILL.md`), deterministic headless tests, structured diagnostics (`KUI001–KUI025`), and the `kpui_mcp` inspection sidecar.

```mermaid
flowchart LR
    State["App State & Transactions"] --> Emit["SlotWriter View Emission"]
    Emit --> Reconcile["Stable Keys (NodeKey / RowKey)"]
    Reconcile --> Layout["Layout Solver & Virtual Lists"]
    Layout --> Scene["Retained Scene & Barriers"]
    Scene --> Render["Direct3D 11 GPU / SIMD CPU"]
```

## How Does KPUI Compare?

| Dimension | `GPUI` | `Egui` | `Iced / Xilem` | `KPUI` |
| --- | --- | --- | --- | --- |
| **Rendering** | GPU only | GPU-first (`wgpu`) | GPU (`wgpu` / tiny-skia) | **Native D3D11 GPU + SIMD CPU** |
| **Update model** | Retained + entity tree | Immediate (full tree) | Declarative generic tree | **Incremental retained deltas** |
| **Footprint** | Larger | Larger with `wgpu` | Heavier + slow generics | **Ultra-compact, target `<= 2.5 MB`** |
| **Authoring feel** | Context & closure heavy | Simple, weaker text | Deep generic nesting | **Zero `'a`, typed routes, phase-safe** |
| **Testing & AI** | Window / screenshot heavy | Basic headless | Long type errors | **Headless `TestHost`, `KUI` codes, `kpui_mcp`** |

## Where KPUI Shines

- **Code editors, terminals, and developer tools**: Smooth 240Hz scrolling, large-file virtualization, dockable split panes, reliable CJK IME, and low memory usage.
- **Data tools and desktop dashboards**: Hundreds of thousands of table rows, virtual trees, multi-column layouts, and instant theme switching.
- **Strict binary-size utilities**: Disable the default GPU feature to ship a pure-CPU app without even linking `d3d11.dll`.

## FAQ

### Does “Win32” mean 32-bit Windows?

No. **Win32** is Microsoft's name for the native Windows C API family (used by both 32-bit and 64-bit Windows). KPUI calls Win32, DWM, DirectComposition, IMM32, and UIA directly via `windows-sys` instead of `winit` to avoid resize black borders, IME candidate drift, focus-stealing popups, and re-entrant modal-loop panics.

KPUI targets **64-bit only**: primary target is Windows `x86_64`, with underlying data formats and backend design ready for Windows `ARM64` (`aarch64`).

### How do I choose between GPU and CPU rendering?

Pick via Cargo features:

- **Default (GPU)**: `default = ["desktop", "gpu", "text-native", "kit"]` using native Direct3D 11 + DirectComposition (with D3D11 WARP fallback when no hardware GPU is available).
- **Pure CPU (smallest footprint)**: disable default features and enable `["desktop", "cpu", "text-native", "kit"]`.
- **Both compiled in**: enable both `gpu` and `cpu` to allow runtime selection or fallback on device loss.

### Are macOS and Linux planned?

Yes. Core runtime, styling, layout, widgets, and extension protocols are **100% platform-agnostic**. After Windows and initial ecosystem apps stabilize, isolated backend crates are planned for **macOS (AppKit + Metal + CoreText)** and **Linux (Wayland + Vulkan)**.

### How does KPUI relate to Kode?

KPUI is the general-purpose UI framework (**Apache-2.0**). [Kode](https://github.com/kongweiguang/kode) is an open-source code editor and terminal workbench (**GPL-3.0-or-later**) built strictly on KPUI's public extension points in a separate repository.

Next: jump into the [Quickstart](/en/start/quickstart/) or read [Core Concepts](/en/start/concepts/).
