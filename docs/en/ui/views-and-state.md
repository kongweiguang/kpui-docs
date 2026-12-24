<!-- @author kongweiguang -->
# Views, Events & State

This guide covers the three everyday building blocks of KPUI apps: **declaring views with `SlotWriter` / `SlotWriterExt`**, **binding events with `Route`**, and **updating state safely with `StoreState` / `Tx`**.

## 1. Declaring Views: `SlotWriter` & `SlotWriterExt`

With `kit` enabled, import **`kpui::kit::SlotWriterExt`** for concise `column`, `hstack`, `label`, and `button` builders (all carrying `#[track_caller]` diagnostics) directly over the monomorphic 32B `SlotWriter`:

```rust
use kpui::kit::SlotWriterExt;
use kpui::prelude::*;

const KEY_PANEL: NodeKey = NodeKey::from_str("panel/root");
const KEY_HEADER: NodeKey = NodeKey::from_str("panel/header");
const KEY_LIST: NodeKey = NodeKey::from_str("panel/list");

fn build_panel(items: &[(u64, &str)]) -> Result<kpui::kernel::StagedChunk, kpui::kernel::EmitError> {
    let mut ui = SlotWriter::new();
    ui.column(KEY_PANEL, StyleId::DEFAULT, |ui| {
        ui.label(KEY_HEADER, StyleId::DEFAULT, "Recent Files");
        ui.column(KEY_LIST, StyleId::DEFAULT, |ui| {
            for &(id, name) in items {
                if let Some(row_key) = RowKey::new(id) {
                    ui.row(row_key, StyleId::DEFAULT, |ui| {
                        ui.label(NodeKey::from_str("name"), StyleId::DEFAULT, name);
                    });
                }
            }
        });
    });
    ui.finish()
}

fn main() {
    let items = [(1, "main.rs"), (2, "lib.rs")];
    assert!(build_panel(&items).is_ok());
}
```

### Practical Tips

- Use `text_static` / `label` for literals (zero copy, zero formatting).
- Use `text_fmt` for dynamic strings—bytes live in the scope's own payload bank and are reclaimed cleanly on the next commit or unmount.
- Unbalanced `begin` / `end` pairs fail cleanly in `finish()` and emit `KUI016`.

## 2. Typed Event Routes (`Route` & `BoundAction`)

Register a pure decoder function once to obtain a `Route<P>`, bind payloads with `route.bind(payload)`, and attach them via `ui.button(...)` or `ui.on_click(...)`:

```rust
use kpui::kit::SlotWriterExt;
use kpui::prelude::*;

#[derive(Clone, Debug)]
enum Action {
    Increment(i64),
}

fn reduce_counter(state: &mut ValueState<i64>, msg: Action, tx: &mut Tx) -> Result<(), ReduceError> {
    let Action::Increment(delta) = msg;
    state.0 = state.0.saturating_add(delta);
    tx.changed(TopicId(1));
    Ok(())
}

fn decode_increment(delta: i64) -> Action {
    Action::Increment(delta)
}

fn main() -> Result<(), Box<dyn core::error::Error>> {
    let mut registry = Registry::new();
    let domain = registry.domain(ValueState(0), reduce_counter)?;
    let inc_route = registry.route(domain.mailbox(), decode_increment)?;

    let mut writer = SlotWriter::for_registry(registry.registry_id());
    writer.button(
        NodeKey::from_str("counter/btn"),
        StyleId::DEFAULT,
        "+1",
        inc_route.bind(1),
    );
    let staged = writer.finish()?;
    assert_eq!(staged.action_count(), 1);
    Ok(())
}
```

## 3. Rollback-Safe State: `ValueState<T>` & `StoreState`

Reducers are transactional: if a reducer returns `Err(ReduceError)` or a child mount fails, KPUI restores state cleanly.

- Use `ValueState<T>` for normal `Clone` state structs.
- Implement `StoreState` explicitly for very large state using reversible edit logs or persistent roots.

Call `tx.changed(TopicId(n))` after mutating state so only affected subscribers re-emit; undeclared mutable transactions conservatively invalidate all subscribers of that domain.

## 4. Stateful Reusable Components: `ComponentDriver`

Implement `ComponentDriver` for units that need local state, prop diffing (`Props: PartialEq + 'static`), rollback-safe `State: StoreState`, typed `Msg`, and lifecycle hooks (`mount`, `on_props_changed`, `update`, `emit`, `paint_scene`, `ime_cursor_area`, `unmount`).

Next: [Styling, Gradients & Themes](/en/ui/styling-and-themes/).
