---
name: kpui
description: Build, style, test, and inspect native Rust desktop UI apps with KPUI (monomorphic SlotWriter, stable NodeKey/RowKey, typed Routes, StyleTable/ThemeTokens, kpui_kit controls, kpui_base, kpui_dock/data/canvas, TestHost, and kpui_mcp). Use whenever writing or debugging KPUI code.
---
<!-- @author kongweiguang -->

# KPUI Agent Skill

Compatible `kpui` commit: `a9df4193b51f99db0ff44c4c75382b0125d36203` (Rust Edition `2024`, MSRV `1.95`, `Apache-2.0`).

## Core Programming Model

1. **Application entry**: Implement `kpui::prelude::Application` with:
   - `type State: StoreState` (use `ValueState<T>` for normal `Clone` state)
   - `type Message: 'static`
   - `type Routes` returned from `register(&mut self, setup: &mut AppSetup<'_, Self::State, Self::Message>)`
   - `fn emit(&self, state: &Self::State, routes: &Self::Routes, scope: ScopeId, writer: &mut SlotWriter)`
   - `fn reducer() -> Reducer<Self::State, Self::Message>` (call `tx.changed(TopicId(n))` after mutating state)
2. **View emission (`SlotWriter`)**:
   - Monomorphic and lifetime-free: never introduce `'a` lifetimes or deep nested generic return types.
   - Use `container(key, style, |ui| { ... })` / `row(row_key, style, |ui| { ... })` or balanced `begin_*` / `end()`.
   - Use `text_static` for literals and `text_fmt` for dynamic strings.
3. **Stable identities**:
   - Use `NodeKey::from_str("parent/child")` for static siblings (unique under each parent).
   - Use `RowKey::new(id)` + `ui.row(row_key, ...)` / `NodeKey::from_row(row_key)` for lists/trees—never screen indices.
4. **Closure-free events**:
   - Register pure decoders once with `setup.route(decode_fn)` (or `registry.route(domain.mailbox(), decode_fn)`).
   - Bind actions with `writer.on_click(route.bind(payload))`—never allocate per-row `Box<dyn Fn>` closures.
5. **Styling & themes**:
   - Use `StyleTable` flyweight deduplication (`StyleId`) and `ColorVal::token(...)` with `Palette` for O(1) theme switching.
   - Use `ThemeTokens::dark()` / `light()` and `kpui::kit::parse_vscode_theme` for VS Code JSONC themes.
6. **Ready-made components & opt-in families**:
   - `kpui::kit` (default feature `kit`): `Button`, `IconButton`, `Checkbox`, `RadioOption`, `ToggleSwitch`, `Splitter`, `Scrollbar`, `ShortcutBadge`, `TextInput` (`InputFlags::SENSITIVE` for secrets), `SearchInput`, `DropdownSelect`, `Menu`, `ModalShell`, `Toast`, `CommandPaletteShell`.
   - `kpui::base`: headless atoms, `FocusNavigator` / `FocusTrap`, `ChordKeymap` (`KeyContextPredicate::when_not_composing` for CJK IME safety), `OverlayStack`, `AnchoredPositioner`, `DragDropCoordinator`.
   - Opt-in zero-feature families: `kpui::dock` (`feature = "dock"`), `kpui::data` (`feature = "data"`), `kpui::canvas` (`feature = "canvas"`).

## Hard Guardrails

- **No panics in libraries or examples**: Never write `.unwrap()`, `.expect()`, `todo!()`, `unimplemented!()`, `dbg!()`, or library-internal `println!()`. Propagate errors with `?`, `Option`, and `Result`.
- **Workspace examples run via `-p`**: Use `cargo run -p hello_counter` (or `-- --desktop`), never `--example hello_counter`.
- **Plugin validation is host-owned**: Only implement `PluginTransport`; never invent a custom validator trait replacing `validate_spec_chunk`.
- **No heavy forbidden deps in core**: Core never links `wgpu`, `naga`, `winit`, `tokio`, `serde`, `taffy`, `stylo`, or `icu_*`.
- **Pre-release dependency**: While `publish = false`, use pinned Git `rev = "a9df4193b51f99db0ff44c4c75382b0125d36203"` or local `path`.

## Verification Loop

1. Compile & unit test: `cargo test --workspace` (or target crate).
2. Deterministic headless UI test: use `kpui_test::TestHost` (`ClockMode::Manual`, `dispatch`, `settle`, `advance_clock_ms`, `assert_lints`, `assert_budget`).
3. Live window inspection (optional):
   - Launch app with inspect enabled: `cargo run -p hello_counter --features kpui/inspect -- --inspect-serve`
   - Attach stdio MCP sidecar: `cargo run -p kpui_mcp -- --stdio --addr 127.0.0.1:PORT --token HEX64_TOKEN`
4. Fix root causes by diagnostic code:
   - `KUI001` duplicate sibling `NodeKey` · `KUI002` invalid geometry · `KUI003` overflow · `KUI004` text clip
   - `KUI005–KUI007` hit area / overlap · `KUI008–KUI009` accessibility / focus reachability · `KUI010` expired handle
   - `KUI011–KUI014` cycles / loops / oversized re-emit / over-probing · `KUI015` oracle mismatch · `KUI016` unbalanced `SlotWriter`
   - `KUI017–KUI025` capacity / phase / revision / lease / `RenderOp` / IME / virtual delta / `SpecChunk` / backend
