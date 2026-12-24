<!-- @author kongweiguang -->
# Releases & Roadmap

This page tracks the current compatible baseline and upcoming milestones for `kpui` and `kpui-docs`. Every release anchors an exact 40-character hexadecimal `kpui` Git commit SHA.

## Current Release: `v0.1.0` (Pre-release Baseline)

- **Compatible `kpui` commit**: `3c67aa9208f86394ca66d4d6cd8ca2c0c78e4b45`
- **License**: `Apache-2.0`
- **Documentation site**: **Fumadocs v16 Spacious** (`21 × 2 = 42` symmetric bilingual pages, dark inset canvas, Mermaid SVG diagrams, multilingual offline search, `Copy Markdown`, and the progressive-disclosure **Agent Skill** bundle `skills/kpui/SKILL.md`).

### What's Ready Today

- **Core runtime**: 32B pure-integer `Slot`, `SlotWriter`, `ScopePayloadBank`, compact `NodeLocator` (`1.40 MiB`-class 10k-node heap), rollback-safe `StoreState`, generational `Route` / `ActionBinding`, and phase-guarded scheduler.
- **Declarative UI, styling & shadows**: `SlotWriterExt` (`column` / `hstack` / `label` / `button`), `JustifyContent` / `AlignItems` / column reflow, `PaintStyle::with_vertical_gradient`, 6-level semantic `Elevation` with a **256 KiB 9-slice Gaussian shadow cache**, `ThemeTokens`, and VS Code JSONC theme parsing.
- **Multi-window & native platform**: `DesktopRuntime` with the 8-stage `WindowCloseState` protocol, `FramePermit`, custom frameless titlebars, live IMM32 CJK IME, UTF-16 clipboard (`ClipboardError`), 12 `CursorIcon` shapes, reverse-order hit routing, wheel input, and synchronous UIA (`WM_GETOBJECT`).
- **Layout, text & rendering**: Five-pass solver, shared-edge DPI snapping, `DirectWrite` / `PinnedPortable` dual text backends, Direct3D 11 AOT `.cso` backend (fixed `quad.hlsl` bounds + WARP vs `kernel_scalar` parity), and pure-safe scalar CPU reference rasterizer.
- **Controls & opt-in families**: All 15 `kpui_kit` controls (`Button`, `IconButton`, `Checkbox`, `RadioOption`, `ToggleSwitch`, `ShortcutBadge`, `Splitter`, `Scrollbar`, `TextInput`, `SearchInput`, `DropdownSelect`, `Menu`, `ModalShell`, `CommandPaletteShell`, `Toast`), `kpui_base`, `kpui_dock`, `kpui_data`, and `kpui_canvas`.
- **Plugins, testing & AI tooling**: Golden-vector-aligned `SpecChunk v1` wire contract & `validate_spec_chunk`, `ExternalSurface` NV12 guard, `kpui_test::TestHost`, `KUI001–KUI025`, `kpui_inspect`, `kpui_mcp`, and `kpui_bench`.

## Roadmap

1. **Opt-in icon & image asset crates**: optional SVG icon pack and image decoders kept outside the `<= 2.5 MB` core.
2. **`64×64` SIMD CPU fast path & expanded interaction benchmarks**.
3. **Kode open-source workbench** ([kpui-rs/kode](https://github.com/kpui-rs/kode), `GPL-3.0-or-later`).
4. **Plugin hosts**: sandboxed child-process and Wasm transports over the frozen `SpecChunk v1` protocol.
5. **Cross-platform backends**: macOS (AppKit + Metal + CoreText) and Linux (Wayland + Vulkan).
