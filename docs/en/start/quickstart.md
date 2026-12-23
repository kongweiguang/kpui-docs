<!-- @author kongweiguang -->
# Quickstart

Get a local environment running, launch the built-in examples, and build your first interactive native app in a few minutes.

## Prerequisites

- **Rust**: `1.95+` (Edition `2024`)
- **Platform**:
  - **Native desktop window**: Windows 10 / 11 (64-bit, `Direct3D 11 + DirectComposition + DirectWrite`)
  - **Headless tests & contract checks**: Windows / Linux / macOS

## 1. Clone and Run the Examples

Examples in the KPUI workspace are standalone member packages—always run them with `-p <name>`:

```powershell
git clone https://github.com/kongweiguang/kpui.git
cd kpui

# Run the headless counter example (all platforms)
cargo run -p hello_counter

# Open a real native desktop window on Windows
cargo run -p hello_counter -- --desktop

# Run the 10,000-node stress fixture
cargo run -p stress_10k_240hz

# Run workspace tests
cargo test --workspace
```

## 2. Add KPUI to Your Project

::: info Pre-release dependency note
While `publish = false` (before crates.io release), depend on a **pinned Git commit `rev`** or a local sibling `path`.
:::

### Via Git

```toml
[dependencies]
kpui = { git = "https://github.com/kongweiguang/kpui.git", rev = "a9df4193b51f99db0ff44c4c75382b0125d36203", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kongweiguang/kpui.git", rev = "a9df4193b51f99db0ff44c4c75382b0125d36203" }
```

### Via Local Path

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }
```

Opt into `"dock"`, `"data"`, or `"canvas"` whenever you need split panes, virtual trees/tables, or a retained 2D vector canvas—unselected families add zero compile time and zero binary bytes.

## 3. Build Your First Interactive Counter

This snippet implements `Application`, registers a typed `Route`, emits UI with `SlotWriter`, and drives updates through `AppRuntime`:

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_VALUE: NodeKey = NodeKey::from_str("counter/value");
const KEY_INCREMENT: NodeKey = NodeKey::from_str("counter/increment");

#[derive(Clone, Debug)]
struct CounterApp;

impl Application for CounterApp {
    type State = ValueState<i64>;
    type Message = i64;
    type Routes = Route<i64>;

    fn initial_state(&self) -> Self::State {
        ValueState(0)
    }

    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        setup.route(identity_delta)
    }

    fn emit(
        &self,
        state: &Self::State,
        route: &Self::Routes,
        _scope: ScopeId,
        writer: &mut SlotWriter,
    ) {
        writer.begin_container(KEY_ROOT, StyleId::DEFAULT);
        writer.text_fmt(KEY_VALUE, format_args!("Count: {}", state.0));
        writer.text_static(KEY_INCREMENT, StyleId::DEFAULT, "Increment");
        writer.on_click(route.bind(1));
        writer.end();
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
    let mut runtime = AppRuntime::new(CounterApp, HeadlessHost::default())?;
    runtime.set_palette(ThemeTokens::dark().to_palette());
    let _scope = runtime.create_scope()?;
    runtime.rebuild_frame()?;
    assert_eq!(runtime.state()?.0, 0);
    Ok(())
}
```

To open a native Windows window, swap `HeadlessHost::default()` for `kpui::host::windows::WindowsRuntimeHost::new(config)?`—see `examples/hello_counter/src/main.rs` for the complete runnable app.

::: tip Coding convention
Library and example code avoids `.unwrap()`, `.expect()`, `todo!()`, `dbg!()`, and library-internal `println!()`. Prefer `?`, `Option`, and `Result` so UI transactions roll back cleanly instead of panicking.
:::

## Next Steps

- [Core Concepts](/en/start/concepts/): stable keys, closure-free routes, and the phase scheduler
- [Built-in Controls](/en/components/kit-controls/): buttons, inputs, menus, modals, and toasts
- [AI Workflow](/en/start/ai-workflow/): `/llms.txt` and live MCP inspection
