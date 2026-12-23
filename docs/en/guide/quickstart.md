<!-- @author kongweiguang -->
# Quickstart

This guide shows how to run KPUI's workspace example package, declare `kpui` via Git or sibling path dependencies prior to crates.io publication, and write idiomatic KPUI code with **zero `'a` lifetimes, zero nested generic views, and zero fallible panic helpers**.

::: info Pre-Publication Channel (`0.1.0-alpha`, M2 Compatibility Baseline)
The current compatible baseline includes `M1 + M2`. The workspace remains `publish = false` until the planned `WP-07b`, `M3`, and `M5` acceptance work completes. Use the pinned Git `rev` or sibling `path` dependency below. Exact compatible revision: `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`.
:::

## 1. Prerequisites & Running the Workspace Demo

- **Rust Toolchain**: `1.95+` (Edition `2024`)
- **Operating System**: Windows 10 / 11 for native `Direct3D 11 + DirectComposition + DirectWrite` presentation (contract compilation and headless verification run on Windows, Linux, and macOS)

Clone the repository and run the `hello_counter` workspace member package (`hello_counter` is a standalone workspace member under `examples/hello_counter`, so **always invoke it with `-p hello_counter`**):

```powershell
git clone https://github.com/kongweiguang/kpui.git
cd kpui

# Run the headless smoke example
cargo run -p hello_counter
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Launch the native desktop window on Windows
cargo run -p hello_counter -- --desktop
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Run the 10k-node stress example and measured gate
cargo run -p stress_10k_240hz
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Run workspace headless contract tests and the benchmark self-test
cargo test --workspace
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --self-test
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

## 2. Adding `kpui` to `Cargo.toml`

### Option A: Git Dependency (Recommended for Standalone Repos)

```toml
[dependencies]
kpui = { git = "https://github.com/kongweiguang/kpui.git", rev = "71dfb3415e6b4089062bad8cbf6e2f806b4713c5", package = "kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kongweiguang/kpui.git", rev = "71dfb3415e6b4089062bad8cbf6e2f806b4713c5", package = "kpui_test" }
```

### Option B: Sibling Checkout `path` Dependency

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }
```

Append `"dock"`, `"data"`, or `"canvas"` to `features` only when needed; unselected zero-feature widget families add `0` compile time and `0` binary bytes.

## 3. Example A: `v0.1` Compiled Contract Baseline (Compiles Today)

This snippet exercises KPUI's core contract invariants—**Seam Builder configuration (`WindowConfig`)**, **checked non-zero row identity (`RowKey::new(1)` + `NodeKey::from_row`)**, **flyweight `StyleTable::new`**, and **`PhaseGuard::new`**—with **zero panic helpers**:

```rust
use kpui::kernel::{Phase, PhaseGuard};
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_LABEL: NodeKey = NodeKey::from_str("counter/label");

fn build_first_row_slot(entity_id: u64, style: StyleId) -> Option<Slot> {
    // RowKey enforces NonZeroU64; propagate None cleanly with ? instead of panic helpers
    let row = RowKey::new(entity_id)?;
    let row_key = NodeKey::from_row(row);
    Some(Slot::new(row_key, SlotKind::Container, style))
}

fn main() {
    let config = WindowConfig::new("Hello KPUI", Size::new(Px(800.0), Px(520.0)))
        .with_resizable(true)
        .with_custom_titlebar(true);

    let styles = StyleTable::new();
    let guard = PhaseGuard::new();
    let mut ui = SlotWriter::new();
    ui.container(KEY_ROOT, StyleId::DEFAULT, |ui| {
        ui.text(KEY_LABEL, "Count: 0");
    });

    let Ok(chunk) = ui.finish() else {
        return;
    };
    let Some(first_row) = build_first_row_slot(1, StyleId::DEFAULT) else {
        return;
    };

    assert_eq!(styles.len(), 1);
    assert_eq!(chunk.slots().len(), 2);
    assert_eq!(core::mem::size_of_val(&first_row), 32);
    assert_eq!(guard.current(), Phase::Idle);
    assert!(config.is_resizable() && config.has_custom_titlebar());
}
```

> Note: Shared style interning is canonically owned by zero-dependency Tier-1 `kpui_style` (`kpui::style::StyleTable`), while `kpui_kit` layers `ThemeTokens` and desktop controls atop it.

## 4. Example B: Implemented M1 + M2 Headless Transactional Counter

This compiling example follows the current `hello_counter` runtime flow. It uses the shared `AppRuntime`, `ThemeTokens`, typed `Route<i64>`, and `ValueState<i64>`. The checked Rust block runs only with `HeadlessHost` and does not depend on any Windows module.

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_VALUE: NodeKey = NodeKey::from_str("counter/value");
const KEY_INCREMENT: NodeKey = NodeKey::from_str("counter/increment");
const TOPIC_COUNT: TopicId = TopicId(1);

#[derive(Clone, Debug)]
struct CounterApp {
    theme: ThemeTokens,
}

impl CounterApp {
    /// Returns the theme used to seed the shared runtime palette.
    fn theme(&self) -> &ThemeTokens {
        &self.theme
    }
}

impl Application for CounterApp {
    type State = ValueState<i64>;
    type Message = i64;
    type Routes = Route<i64>;

    /// Creates the initial counter state.
    fn initial_state(&self) -> Self::State {
        ValueState(0)
    }

    /// Registers the typed increment route for this application domain.
    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        setup.route(identity_delta)
    }

    /// Emits stable slots and binds the increment action without per-row closures.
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

    /// Supplies the monomorphic reducer used by the runtime.
    fn reducer() -> Reducer<Self::State, Self::Message> {
        reduce_counter
    }
}

/// Keeps route payload decoding monomorphic and allocation-free.
fn identity_delta(delta: i64) -> i64 {
    delta
}

/// Applies a count change and declares its narrow topic mutation.
fn reduce_counter(
    state: &mut ValueState<i64>,
    delta: i64,
    transaction: &mut Tx,
) -> Result<(), ReduceError> {
    state.0 = state.0.saturating_add(delta);
    transaction.changed(TOPIC_COUNT);
    Ok(())
}

/// Creates the shared runtime, seeds its theme, and commits the first application scope.
fn make_runtime<H: RuntimeHost>(
    app: CounterApp,
    host: H,
) -> Result<(AppRuntime<CounterApp, H>, ScopeId), RuntimeError> {
    let theme = app.theme().clone();
    let mut runtime = AppRuntime::new(app, host)?;
    runtime.set_palette(theme.to_palette());
    let scope = runtime.create_scope()?;
    runtime.rebuild_frame()?;
    Ok((runtime, scope))
}

fn main() -> Result<(), RuntimeError> {
    let app = CounterApp {
        theme: ThemeTokens::dark(),
    };
    let (mut runtime, root) = make_runtime(app, HeadlessHost::default())?;
    runtime.activate(root, 2)?;
    assert_eq!(runtime.state()?.0, 1);
    Ok(())
}
```

Next, read [Mental Model: Identity & Phases](/en/guide/mental-model) to understand how `Slot` chunks reconcile into persistent `NodeId`s.
