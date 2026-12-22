<!-- @author kongweiguang -->
# Quickstart

This guide shows how to run KPUI's workspace example package, declare `kpui` via Git or sibling path dependencies prior to crates.io publication, and write idiomatic KPUI code with **zero `'a` lifetimes, zero nested generic views, and zero fallible panic helpers**.

::: info Pre-Publication Channel (`0.1.0-alpha` Contract Baseline)
Until `M1–M3` runtime acceptance and all three `KUI015` Equivalence Oracles are certified, the `kpui` workspace sets `publish = false`. Depend on `kpui` via its **GitHub repository** or a **sibling local `path`** as shown below.
:::

## 1. Prerequisites & Running the Workspace Demo

- **Rust Toolchain**: `1.95+` (Edition `2024`)
- **Operating System**: Windows 10 / 11 for native `Direct3D 11 + DirectComposition + DirectWrite` presentation (contract compilation and headless verification run on Windows, Linux, and macOS)

Clone the repository and run the `hello_counter` workspace member package (`hello_counter` is a standalone workspace member under `examples/hello_counter`, so **always invoke it with `-p hello_counter`**):

```powershell
git clone https://github.com/kongweiguang/kpui.git
cd kpui

# Run the standalone workspace example package
cargo run -p hello_counter
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Execute workspace contract unit tests and ABI self-checks
cargo test --workspace
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --self-test
```

## 2. Adding `kpui` to `Cargo.toml`

### Option A: Git Dependency (Recommended for Standalone Repos)

```toml
[dependencies]
kpui = { git = "https://github.com/kongweiguang/kpui.git", rev = "e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307", package = "kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kongweiguang/kpui.git", rev = "e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307", package = "kpui_test" }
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

## 4. Example B: `M1–M3` Transactional Counter Target (Runtime Blueprint)

Once the `M1–M2` runtime scheduler is wired, interactive views preserve the exact same **lifetime-free plain-function signature and 16-byte `ActionBinding { route: RouteId, payload: u64 }` routing**:

```rust ignore
// [M1-M3 Engine Implementation Target Blueprint]
use kpui::prelude::*;

const KEY_PANEL: NodeKey = NodeKey::from_str("counter/panel");
const KEY_LABEL: NodeKey = NodeKey::from_str("counter/label");
const KEY_INC_BTN: NodeKey = NodeKey::from_str("counter/inc_btn");
const TOPIC_COUNT: TopicId = TopicId(1);

pub struct CounterStore {
    pub count: i64,
    pub inc_route: Route<i64>,
}

pub enum CounterMsg {
    Add(i64),
}

/// State mutation is legal exclusively inside Phase::Reduce transactions.
pub fn reduce_counter(
    store: &mut CounterStore,
    msg: CounterMsg,
    tx: &mut Tx,
) -> Result<(), ReduceError> {
    match msg {
        CounterMsg::Add(delta) => {
            store.count = store.count.saturating_add(delta);
            tx.changed(TOPIC_COUNT);
        }
    }
    Ok(())
}

/// UI emitter: 0 lifetime parameters, 0 generic return trees, 0 heap closures.
pub fn emit_counter(cx: &ReadCtx, store_id: StoreId<CounterStore>, ui: &mut SlotWriter) {
    let (count, binding) = cx.read_topic(store_id, TOPIC_COUNT, |s| {
        (s.count, s.inc_route.bind(1))
    });

    ui.begin_container(KEY_PANEL, StyleId::DEFAULT);
    ui.text_fmt(KEY_LABEL, format_args!("Count: {count}"));
    ui.begin_container(KEY_INC_BTN, StyleId::DEFAULT);
    ui.on_click(binding);
    ui.text(NodeKey::from_str("counter/inc_text"), "+1");
    ui.end();
    ui.end();
}
```

Next, read [Mental Model: Identity & Phases](/en/guide/mental-model) to understand how `Slot` chunks reconcile into persistent `NodeId`s.
