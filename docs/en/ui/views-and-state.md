<!-- @author kongweiguang -->
# Views, Events & State

This guide covers the three everyday building blocks of KPUI apps: **declaring views with `SlotWriter`**, **binding events with `Route`**, and **updating state safely with `StoreState` / `Tx`**.

## 1. Declaring Views with `SlotWriter`

`SlotWriter` is KPUI's single view emission API. Use paired `begin_container` / `end` calls or scoped closures (`container` / `row`):

```rust
use kpui::prelude::*;

const KEY_PANEL: NodeKey = NodeKey::from_str("panel/root");
const KEY_HEADER: NodeKey = NodeKey::from_str("panel/header");
const KEY_LIST: NodeKey = NodeKey::from_str("panel/list");

fn build_panel(items: &[(u64, &str)]) -> Result<kpui::kernel::StagedChunk, kpui::kernel::EmitError> {
    let mut ui = SlotWriter::new();
    ui.container(KEY_PANEL, StyleId::DEFAULT, |ui| {
        ui.text(KEY_HEADER, "Recent Files");
        ui.container(KEY_LIST, StyleId::DEFAULT, |ui| {
            for &(id, name) in items {
                if let Some(row_key) = RowKey::new(id) {
                    ui.row(row_key, StyleId::DEFAULT, |ui| {
                        ui.text(NodeKey::from_str("name"), name);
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

- Use `text_static` for literal strings (zero copy, zero formatting).
- Use `text_fmt` for dynamic strings—bytes live in the scope's own payload bank and are reclaimed cleanly on the next commit or unmount.
- Unbalanced `begin` / `end` pairs fail cleanly in `finish()` and report `KUI016`.

## 2. Typed Event Routes (`Route` & `BoundAction`)

Register a pure decoder function once to obtain a `Route<P>`, then bind payloads during emission:

```rust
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

fn main() -> Result<(), kpui::kernel::RegisterError> {
    let mut registry = Registry::new();
    let domain = registry.domain(ValueState(0), reduce_counter)?;
    let inc_route = registry.route(domain.mailbox(), decode_increment)?;
    let _bound: BoundAction = inc_route.bind(1);
    Ok(())
}
```

`SlotWriter::on_click(bound)` verifies the owning registry and packs the binding into a compact **16-byte `ActionBinding`**.

## 3. Rollback-Safe State: `ValueState<T>` & `StoreState`

Reducers are transactional: if a reducer returns `Err(ReduceError)` or a child mount fails, KPUI restores state cleanly.

- Use `ValueState<T>` for normal `Clone` state structs.
- Implement `StoreState` explicitly for very large state (such as document buffers) using reversible edit logs or persistent roots.

After mutating state, call `tx.changed(TopicId(n))` so only affected subscribers re-emit. If a mutable transaction omits topic declarations, KPUI conservatively invalidates all subscribers of that domain to prevent stale UI.

## 4. Stateful Reusable Components: `ComponentDriver`

When a UI unit needs local state, prop diffing, and cleanup hooks, implement `ComponentDriver`:

- `Props: PartialEq + 'static` (`on_props_changed` runs only when props actually differ)
- `State: StoreState` (participates in rollback and headless reconstruction)
- `Msg: 'static` (typed local updates via `update`)
- Lifecycle: `mount`, `on_props_changed`, `update`, `emit`, `paint_scene`, `ime_cursor_area`, and `unmount`.

Next: [Styling & Themes](/en/ui/styling-and-themes/).
