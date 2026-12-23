<!-- @author kongweiguang -->
# Releases & Roadmap

This page tracks the current compatible baseline and upcoming milestones for `kpui` and `kpui-docs`. Every release anchors an exact 40-character hexadecimal `kpui` Git commit SHA.

## Current Release: `v0.1.0` (Pre-release Baseline)

- **Compatible `kpui` commit**: `a9df4193b51f99db0ff44c4c75382b0125d36203`
- **License**: `Apache-2.0`
- **Documentation site**: Upgraded from VitePress to **Fumadocs v16 Spacious** (inset dark canvas layout, Mermaid SVG diagrams, 32-page symmetric bilingual static export, multilingual offline search, and `Copy Markdown`).

### What's Ready Today

- **Core runtime**: 32B pure-integer `Slot`, `SlotWriter`, `ScopePayloadBank`, rollback-safe `StoreState`, generational `Route` / `ActionBinding`, phase-guarded scheduler, and `DirtyFlags`.
- **Styling & theming**: Flyweight `StyleTable`, live `Palette` switching, `ThemeTokens::dark()` / `light()`, and VS Code JSONC theme parsing (`parse_vscode_theme`).
- **Layout & text**: Five-pass solver, cumulative `f64` shared-edge DPI snapping, `DirectWrite` / `PinnedPortable` dual text backends, `Arc<ParagraphLayout>` SSOT, and selection-safe `TextSession` CJK IME.
- **Rendering & host**: Native Windows Win32 + DirectComposition host, UIA accessibility bridge, Direct3D 11 AOT `.cso` backend (including WARP `TilePolicy`), and pure-safe scalar CPU reference rasterizer.
- **Controls & opt-in families**: `kpui_base` headless atoms, `kpui_kit` desktop controls, `kpui_dock`, `kpui_data`, and `kpui_canvas`.
- **Testing & AI tooling**: `kpui_test::TestHost`, `KUI001–KUI025` diagnostics, `kpui_inspect`, `kpui_mcp` stdio sidecar, and `kpui_bench`.

## Roadmap

1. **Performance & verification hardening**: `64×64` SIMD CPU fast path, expanded interaction benchmarks, and full three-oracle differential coverage.
2. **Kode open-source workbench** (`kongweiguang/kode`, `GPL-3.0-or-later`): real-world code editor, ConPTY terminal, side-by-side Git diff, and zero-WebView previews built strictly on KPUI's public extensions.
3. **Plugin hosts**: sandboxed child-process and Wasm transports layered on the frozen `SpecChunk v1` wire contract.
4. **Cross-platform backends**: isolated macOS (AppKit + Metal + CoreText) and Linux (Wayland + Vulkan) backend crates.
