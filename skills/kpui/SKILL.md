---
name: kpui
description: >-
  Build, style, test, debug, and inspect native Rust desktop UI applications with KPUI
  (`kpui::prelude::*`, monomorphic `SlotWriter`, stable `NodeKey`/`RowKey`, typed closure-free
  `Route`, transactional `StoreState`/`ValueState`, `StyleTable`/`ThemeTokens`, `kpui::kit`,
  `kpui::base`, `kpui::dock`/`data`/`canvas`), implement KPUI's eight open extension families,
  triage `KUI001`–`KUI025` diagnostics, use `kpui_test::TestHost` and `kpui_mcp`, and enforce
  KPUI engineering guardrails. Use whenever writing, reviewing, or debugging KPUI code.
---
<!-- @author kongweiguang -->

# KPUI Agent Skill

Official progressive-disclosure guide for **KPUI** (`kpui-rs/kpui`), a lightweight, high-performance native Rust desktop UI framework (Direct3D 11 + DirectComposition + DirectWrite on Windows, plus a pure-safe CPU rasterizer and portable text backend).

## Baseline & Dependency Setup

- **Compatible `kpui` commit**: `3c67aa9208f86394ca66d4d6cd8ca2c0c78e4b45`
- **Toolchain & License**: Rust Edition `2024`, MSRV `1.95`, `Apache-2.0`
- **Workspace**: 28 packages (24 libraries + 2 CLI tools `kpui_bench`, `kpui_mcp` + 2 examples `hello_counter`, `stress_10k_240hz`)
- **Default `kpui` features**: `default = ["desktop", "gpu", "text-native", "kit"]`
- **Optional `kpui` features**: `cpu`, `text-portable`, `dock`, `data`, `canvas`, `ext`, `diagnostics`, `inspect`

While `publish = false`, depend on a pinned Git `rev` or local `path`:

```toml
[dependencies]
kpui = { git = "https://github.com/kpui-rs/kpui", rev = "3c67aa9208f86394ca66d4d6cd8ca2c0c78e4b45" }
# Or sibling checkout:
# kpui = { path = "../kpui/crates/kpui" }
# Opt-in widget families / headless backends:
# kpui = { path = "../kpui/crates/kpui", features = ["desktop", "gpu", "text-native", "kit", "dock", "data", "canvas"] }
# Portable headless test configuration:
# kpui = { path = "../kpui/crates/kpui", default-features = false, features = ["cpu", "text-portable", "kit"] }
```

## Agent Workflow

1. **Check the project's `Cargo.toml` first**: identify enabled `kpui` features, pinned `rev` or local `path`, and target OS (Windows native vs portable headless).
2. **Load the matching reference file before coding**: never guess signatures from React, CSS, `egui`, `iced`, or `gpui`. Use the [Progressive Reference Map](#progressive-reference-map) below.
3. **Write monomorphic, panic-free KPUI code**: follow the [Non-Negotiable Rules](#non-negotiable-rules) and emit views strictly through `SlotWriter`.
4. **Verify before finishing**: run unit tests, `kpui_test::TestHost` checks, `kpui_mcp` live inspection when debugging a running window, and `kpui_bench --check-policy` inside the `kpui` workspace.

## Non-Negotiable Rules

- **Never invent APIs.** Confirm every type, method, and feature gate in `references/` or the actual `kpui` source.
- **Monomorphic `SlotWriter` emission only.** Zero `'a` lifetimes on application-facing slots/actions/view outputs, zero deeply nested generic return types, and zero per-row `Box<dyn Fn>` closures. With feature `kit`, `kpui::kit::SlotWriterExt` provides thin `column`, `hstack`, `label`, and `button` helpers.
- **Multi-window & styling helpers.** `DesktopRuntime` manages `WindowRole::Primary / Auxiliary` windows with the 8-stage `WindowCloseState` protocol; `LayoutStyle` supports `JustifyContent` / `AlignItems`; `PaintStyle` supports `with_vertical_gradient(top, bottom)` and 6-level semantic `Elevation` (256 KiB 9-slice shadow cache). Note that core does not bundle an SVG icon library—use `CursorIcon` (12 system cursors), `IconButton::new(icon, label)` (icon fonts/glyphs), `AssetId`, `CanvasPath`, or `ExternalSurface`.
- **Stable parent-local identities.** Use `NodeKey::from_str("parent/child")` or `key.child(n)` for static siblings, and `RowKey::new(id)` (`NonZeroU64`) with `ui.row(row_key, ...)` for dynamic lists—never screen indices. Duplicate sibling keys fail transactionally and emit `KUI001`.
- **Closure-free typed events.** Register pure decoder function pointers once with `setup.route(decode_fn)` (or `registry.route(domain.mailbox(), decode_fn)`) and attach payloads via `writer.on_click(route.bind(payload))`.
- **Explicit transactional state.** Wrap ordinary `Clone` state in `ValueState<T>` or implement `StoreState` (`checkpoint`, `rollback`, `reconstruct`). Mutate state only inside `Phase::Reduce` and declare fine-grained changes with `tx.changed(TopicId(n))`.
- **Private-field Seam Builders.** Cross-seam configuration and snapshot types keep private fields with `new()` / `default()`, chainable `with_*` builders, and `C-GETTER` accessors (`field()`, `is_*()`, `has_*()`).
- **Zero panics in libraries and examples.** Never write `.unwrap()`, `.expect()`, `todo!()`, `unimplemented!()`, `dbg!()`, or library-internal `println!()` / `eprintln!()`. Propagate errors with `?`, `Option`, and `Result`.
- **Run workspace examples via `-p`.** Use `cargo run -p hello_counter` (or `-- --desktop`), never single-file example flags.
- **Host-owned plugin validation.** For plugins, only implement `PluginTransport`; never replace or bypass host-owned `validate_spec_chunk`.
- **Zero forbidden heavy deps in core.** Core crates never link `wgpu`, `naga`, `winit`, `tokio`, `serde`, `serde_json`, `anyhow`, `thiserror`, `taffy`, `stylo`, `icu_*`, `smallvec`, or `arc-swap`.

## Minimal Complete Application Recipe

This example runs headlessly via `HeadlessHost`. On Windows (`#[cfg(windows)]`), replace `HeadlessHost::default()` with `kpui::host::windows::WindowsRuntimeHost::new(WindowConfig::new("KPUI Counter", Size::new(Px(640.0), Px(400.0))).with_resizable(true).with_custom_titlebar(true))?` and call `runtime.run_until_close()`.

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_VALUE: NodeKey = NodeKey::from_str("counter/value");
const KEY_INC: NodeKey = NodeKey::from_str("counter/increment");

#[derive(Clone, Debug)]
struct CounterApp {
    theme: ThemeTokens,
}

#[derive(Clone, Copy, Debug)]
struct CounterRoutes {
    increment: Route<i64>,
    panel_style: StyleId,
}

impl Application for CounterApp {
    type State = ValueState<i64>;
    type Message = i64;
    type Routes = CounterRoutes;

    fn initial_state(&self) -> Self::State {
        ValueState(0)
    }

    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        let increment = setup.route(identity_delta)?;
        let panel_style = setup
            .intern_style(
                StyleEntry::new().with_paint(
                    PaintStyle::new().with_background(ColorVal::token(ThemeTokenId::SURFACE)),
                ),
            )
            .unwrap_or(StyleId::DEFAULT);
        Ok(CounterRoutes {
            increment,
            panel_style,
        })
    }

    fn emit(
        &self,
        state: &Self::State,
        routes: &Self::Routes,
        _scope: ScopeId,
        writer: &mut SlotWriter,
    ) {
        writer.container(KEY_ROOT, routes.panel_style, |ui| {
            ui.text_fmt(KEY_VALUE, format_args!("Count: {}", state.0));
            ui.text_static(KEY_INC, StyleId::DEFAULT, "Increment");
            ui.on_click(routes.increment.bind(1));
        });
    }

    fn reducer() -> Reducer<Self::State, Self::Message> {
        reduce_counter
    }
}

fn identity_delta(delta: i64) -> i64 {
    delta
}

fn reduce_counter(
    state: &mut ValueState<i64>,
    delta: i64,
    tx: &mut Tx,
) -> Result<(), ReduceError> {
    state.0 = state.0.saturating_add(delta);
    tx.changed(TopicId(1));
    Ok(())
}

fn main() -> Result<(), RuntimeError> {
    let app = CounterApp {
        theme: ThemeTokens::dark(),
    };
    let palette = app.theme.to_palette();
    let mut runtime = AppRuntime::new(app, HeadlessHost::default())?;
    runtime.set_palette(palette);
    let scope = runtime.create_scope()?;
    runtime.rebuild_frame()?;
    runtime.activate(scope, 2)?;
    assert_eq!(runtime.state()?.0, 1);
    Ok(())
}
```

## Quick API & Component Catalog

| Layer | Feature | Key Exports |
| --- | --- | --- |
| **Core Facade** | *(always)* | `Application`, `AppSetup`, `AppRuntime`, `SlotWriter`, `Route`, `BoundAction`, `StoreState`, `ValueState`, `Tx`, `ReadCtx`, `NodeKey`, `RowKey`, `StyleTable`, `Palette`, `VariantSet` |
| **Kit Controls** | `kit` *(default)* | `Button`, `IconButton`, `Checkbox`, `RadioOption`, `ToggleSwitch`, `Splitter`, `Scrollbar`, `ShortcutBadge`, `TextInput` (`InputFlags::SENSITIVE`), `SearchInput`, `DropdownSelect`, `Menu`, `ModalShell`, `Toast`, `CommandPaletteShell`, `ThemeTokens`, `parse_vscode_theme` |
| **Headless Base** | *(always)* | `ButtonBase`, `CheckboxBase`, `ToggleBase`, `TabBase`, `MenuItemBase`, `SplitterBase`, `FocusNavigator`, `FocusTrap`, `ChordKeymap`, `KeyContextPredicate::when_not_composing`, `OverlayStack`, `AnchoredPositioner`, `DragDropCoordinator` |
| **Widget Families** | `dock`, `data`, `canvas` | `kpui::dock` (`DockTree`, `PanelId`, snapshots), `kpui::data` (`VirtualTree`, `DataTableModel`, `ColumnSpec`), `kpui::canvas` (`RetainedCanvas`, `CanvasCamera`, `HitResult`) |
| **8 Open Extensions** | *(trait crate)* | `LayoutAlgorithm` (+ `RowSource`), `ComponentDriver`, `CanvasPainter`, `RenderPass`, `ExternalSurface`, `TextBackend`, `PlatformHost` + `PlatformPopupHost` (+ `RenderBackend`), `PluginTransport` (+ host `validate_spec_chunk`) |

## Progressive Reference Map

Load only the reference file matching your task *before* writing code:

| Topic | File | Load when… |
| --- | --- | --- |
| Views, State & Routes | [views-state-and-routes.md](references/views-state-and-routes.md) | Writing `Application`, `SlotWriter`, `RowKey`, `Route`, `StoreState`/`Tx`, `ReadCtx`, or 240 Hz presentation `PropBinding` signals |
| Styling & Themes | [styling-and-themes.md](references/styling-and-themes.md) | Using `StyleTable`, `LayoutStyle`, `PaintStyle`, `Palette`, `ThemeTokenId`, `VariantSet`, `ThemeTokens`, or VS Code JSONC themes |
| Controls & Interaction | [controls-and-interaction.md](references/controls-and-interaction.md) | Using `kpui::kit` widgets or `kpui::base` focus traps, chord keymaps, IME-safe shortcuts, overlays, positioning, or drag-and-drop |
| Layout, Lists & Text | [layout-lists-and-text.md](references/layout-lists-and-text.md) | Implementing 5-pass layout constraints, shared-edge DPI snapping, `VirtualIndex`/`realize_viewport`, `ParagraphLayout`, or `TextSession` CJK IME |
| Dock, Data & Canvas | [families-dock-data-canvas.md](references/families-dock-data-canvas.md) | Using opt-in zero-feature families `kpui::dock`, `kpui::data`, or `kpui::canvas` |
| Extensions & Plugins | [extensions-and-plugins.md](references/extensions-and-plugins.md) | Implementing any of the 8 Open Extension Families, custom `ParagraphLayout::build_checked`, AOT shaders, or `SpecChunk v1` plugins |
| Testing, Diagnostics & MCP | [testing-diagnostics-and-mcp.md](references/testing-diagnostics-and-mcp.md) | Writing `kpui_test::TestHost` tests, debugging `KUI001`–`KUI025`, or connecting `kpui_mcp` to `--inspect-serve` |
| Architecture & Guardrails | [architecture-and-guardrails.md](references/architecture-and-guardrails.md) | Checking the 28-package crate graph, anti-patterns, `unsafe` allowlist, dependency blacklist, or `kpui_bench` budgets/gates |

## Verification & Diagnostics Quick Loop

```powershell
# 1. Compile and run headless tests
cargo test --workspace

# 2. Launch a live app with loopback inspection (implies diagnostics)
cargo run -p hello_counter --features kpui/inspect -- --inspect-serve

# 3. Attach the standalone MCP stdio sidecar (7 tools: ui_snapshot, ui_diff, ui_find, ui_act, ui_lint, ui_explain, ui_perf)
cargo run -p kpui_mcp -- --stdio --addr 127.0.0.1:PORT --token HEX64_TOKEN

# 4. Run kpui workspace static policy & allocator self-test (inside kpui repo)
cargo run -p kpui_bench -- --self-test --check-policy
```

Quick diagnostic triage (full table and root-cause fixes in [testing-diagnostics-and-mcp.md](references/testing-diagnostics-and-mcp.md)):

- `KUI001`–`KUI004`: duplicate sibling key, invalid geometry, unexpected overflow, text clip
- `KUI005`–`KUI009`: empty/overlapping/undersized hitbox, missing accessible name, unreachable focus
- `KUI010`–`KUI015`: stale handle, layout cycle, wakeup/effect loop, oversized re-emit, virtual over-probing, oracle divergence
- `KUI016`–`KUI025`: unbalanced `SlotWriter`, capacity exhausted, illegal phase, missing dep/rev, bad lease, `RenderOp` barrier, text/IME range, virtual delta, `SpecChunk v1`, platform/backend failure
