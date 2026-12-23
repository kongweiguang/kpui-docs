<!-- @author kongweiguang -->
# Views, State, Routes & Signals

Contents: `Application` & `AppSetup`, `AppRuntime` API, complete `SlotWriter` methods, 32B `Slot` & `ScopePayloadBank`, `Registry`/`Route`/`BoundAction`, `StoreState`/`ValueState`/`Tx`/`ReadCtx`, 240 Hz `PropBinding` signals, and the `7 + Idle` phase machine.

## 1. `Application`, `AppSetup` & `AppRuntime`

`kpui::Application` wires typed state, a synchronous reducer, route/signal/style registration, and monomorphic scope emission onto one shared runtime for desktop and headless hosts.

| `AppSetup` Method | Signature | Purpose |
| --- | --- | --- |
| `route` | `fn route<P: ActionPayload>(&mut self, decode: fn(P) -> M) -> Result<Route<P>, RegisterError>` | Registers a pure decoder pointer on the app's domain mailbox |
| `signal` | `fn signal(&mut self, initial: f32) -> Result<SignalId, RegisterError>` | Registers a generational presentation scalar for 240 Hz updates |
| `intern_style` | `fn intern_style(&mut self, style: StyleEntry) -> Result<StyleId, StyleError>` | Deduplicates a shared style entry into the runtime's `StyleTable` |

Key `AppRuntime<A, H>` methods:
- Construction & lifecycle: `AppRuntime::new(app, host)?`, `create_scope()? -> ScopeId`, `rebuild_frame()? -> &FramePlan`, `set_palette(palette)`, `run_until_close()`.
- Interaction: `dispatch_message(msg)? -> TransactionOutcome`, `activate(scope, slot_index)? -> TransactionOutcome`, `tick_signal(signal, value)? -> PresentationUpdate`.
- Inspection: `state()?`, `routes()`, `style_table()`, `kernel()`, `frame_plan()`, `painter_order_plan() -> &[RenderOp]`, `frame_metrics()`, `signal_value(signal)`, `phase_guard()`, `host()`.

## 2. Complete `SlotWriter` API

`SlotWriter` emits flat 32-byte POD `Slot` records and scope-owned UTF-8 payloads (`ScopePayloadBank`). It is sticky-error guarded: once any error happens (duplicate key, unbalanced `end()`, capacity overflow, foreign registry route), subsequent writes become no-ops and `finish()` / `finish_into()` returns the exact `EmitError`.

| Method | Signature / Usage | Notes |
| --- | --- | --- |
| `new` | `SlotWriter::new()` | Unbound writer (rejects registry-owned actions) |
| `for_registry` | `SlotWriter::for_registry(registry_id)` | Accepts actions and components owned by `registry_id` |
| `with_capacity` | `SlotWriter::with_capacity(slot_cap, payload_bytes_cap)` | Preallocates reusable scratch storage |
| `clear_keep_capacity` | `writer.clear_keep_capacity()` | Resets state for zero-alloc warm re-emits |
| `container` | `writer.container(key: NodeKey, style: StyleId, body)` | Preferred closure-scoped container (auto-pairs `end()`) |
| `row` | `writer.row(row: RowKey, style: StyleId, body)` | Preferred row container in the separate `ROW_KEYED` namespace |
| `begin_container` / `end` | `writer.begin_container(key, style); ...; writer.end();` | Manual pairing; mismatch triggers `KUI016` |
| `begin_row` / `end` | `writer.begin_row(row_key, style); ...; writer.end();` | Manual row-keyed container pairing |
| `text` | `writer.text(key, text: &str)` | Dynamic UTF-8 with `StyleId::DEFAULT` |
| `text_styled` | `writer.text_styled(key, style, text: &str)` | Dynamic UTF-8 with explicit `StyleId` |
| `text_fmt` | `writer.text_fmt(key, format_args!(...))` | Streams formatted text directly into `ScopePayloadBank` |
| `text_fmt_styled` | `writer.text_fmt_styled(key, style, format_args!(...))` | Styled formatted text into `ScopePayloadBank` |
| `text_static` | `writer.text_static(key, style, text: &'static str)` | Zero-copy static string descriptor |
| `sub_scope` | `writer.sub_scope(key, child_scope: ScopeId)` | Mounts an independently emitted child scope |
| `component` | `writer.component(key, driver_id: ComponentId<D>, props)` | Mounts a stateful `ComponentDriver` after checking `registry_id` |
| `on_click` | `writer.on_click(action: BoundAction)` | Validates owning `registry_id` and lowers to 16B `ActionBinding` on the last emitted slot |
| `bind_prop` | `writer.bind_prop(binding: PropBinding)` | Attaches a presentation-only signal binding to `target_slot` |
| `has_error` | `writer.has_error() -> bool` | Reports whether a sticky error has been captured |
| `finish` / `finish_into` | `writer.finish()?` / `writer.finish_into(&mut staged)?` | Validates container balance and produces `StagedChunk` |

### Key & Identity Rules

- **Reconciliation key**: `(ScopeId, parent NodeId, LocalNodeKey { key, is_row_keyed })`. Two sibling cards may both have a child named `NodeKey::from_str("label")` safely because their parents differ.
- **Row namespace**: `ui.row(row_key, ...)` sets `SlotFlags::ROW_KEYED`, keeping `RowKey(NonZeroU64)` disjoint from static `NodeKey`s under the same parent.
- **Duplicate sibling keys**: Never auto-salted; rejected transactionally as `EmitError::DuplicateSiblingKey` (`KUI001`) while keeping the last good committed frame intact.
- **ABA safety**: Generational handles (`ScopeId`, `NodeId`, `RouteId`, `SignalId`) permanently retire their slot at generation `u32::MAX` instead of wrapping.

```rust
use kpui::prelude::*;

const KEY_PANEL: NodeKey = NodeKey::from_str("panel/root");
const KEY_TITLE: NodeKey = NodeKey::from_str("panel/title");
const KEY_LIST: NodeKey = NodeKey::from_str("panel/list");
const KEY_NAME: NodeKey = NodeKey::from_str("row/name");

fn emit_file_list(items: &[(u64, &str)]) -> Result<kpui::kernel::StagedChunk, kpui::kernel::EmitError> {
    let mut ui = SlotWriter::new();
    ui.container(KEY_PANEL, StyleId::DEFAULT, |ui| {
        ui.text_static(KEY_TITLE, StyleId::DEFAULT, "Recent Files");
        ui.container(KEY_LIST, StyleId::DEFAULT, |ui| {
            for &(id, name) in items {
                if let Some(row_key) = RowKey::new(id) {
                    ui.row(row_key, StyleId::DEFAULT, |ui| {
                        ui.text(KEY_NAME, name);
                    });
                }
            }
        });
    });
    ui.finish()
}

fn main() {
    let chunk = emit_file_list(&[(10, "main.rs"), (20, "lib.rs")]);
    assert!(chunk.is_ok());
}
```

## 3. `Slot` (32 B) & `ScopePayloadBank`

- `Slot` is strictly 32 bytes of pure integers (`key: NodeKey`, `style: StyleId`, `payload: u32`, `first_child: u32`, `next_sibling: u32`, `binding: u32`, `kind: u16`, `flags: u16`).
- Dynamic strings (`text`, `text_fmt`) are written to the committed chunk's own `ScopePayloadBank`—never an ever-growing global string interner. When a chunk retires, its bank storage is reclaimed/reused cleanly.
- `ChunkDiff` compares slots **plus** payload bytes, bindings, and external revisions so changing dynamic text at the same `payload == 0` index is never misclassified as `identical_skip`.

## 4. `Registry`, `Route<P>`, `StoreState` & `Tx`

```rust
use kpui::prelude::*;

#[derive(Clone, Debug)]
enum CounterMsg {
    Add(i64),
}

fn reduce_counter(state: &mut ValueState<i64>, msg: CounterMsg, tx: &mut Tx) -> Result<(), ReduceError> {
    let CounterMsg::Add(delta) = msg;
    state.0 = state.0.saturating_add(delta);
    tx.changed(TopicId(1));
    Ok(())
}

fn decode_add(delta: i64) -> CounterMsg {
    CounterMsg::Add(delta)
}

fn main() -> Result<(), kpui::kernel::RegisterError> {
    let mut registry = Registry::new();
    let domain = registry.domain(ValueState(0_i64), reduce_counter)?;
    let add_route: Route<i64> = registry.route(domain.mailbox(), decode_add)?;
    let bound: BoundAction = add_route.bind(5);

    let mut ui = SlotWriter::for_registry(registry.registry_id());
    ui.text_static(NodeKey::from_str("btn/add"), StyleId::DEFAULT, "+5");
    ui.on_click(bound);
    assert!(ui.finish().is_ok());
    Ok(())
}
```

- **`StoreState` contract** (no blanket `impl<T: Clone> StoreState for T` to prevent `Arc<Mutex<T>>` from bypassing rollback):
  - Use `ValueState<T>` for normal `Clone + 'static` state structs.
  - Implement `StoreState` (`type Checkpoint`, `checkpoint(&self)`, `rollback(&mut self, cp)`, `reconstruct(&cp)`) explicitly for large documents or persistent trees.
- **`Tx` rules**:
  - Always call `tx.changed(TopicId(n))` after mutating state. If any mutable invocation omits `tx.changed`, `Tx` sets `has_unannotated_mutation` and invalidates **all** subscribers of that domain to avoid stale UI.
  - Queue deferred work with `tx.effect(Effect::new(tag, payload))` (FIFO after commit).
  - Read other domains safely using pre-transaction snapshots via `tx.read_committed(other_domain_handle)?`.
- **`ReadCtx` topic subscriptions**:
  - Record `(DomainId, TopicId)` via `read.record_domain_topic(domain, TopicId(n))` (or `record_topic(TopicId(n))` for single-domain fixtures). Unmounting removes edges in `O(deg(scope))`.

## 5. Presentation-Only 240 Hz Signals (`PropBinding`)

For smooth color or horizontal offset animations without running `Reduce`, `Emit`, or `Layout`, register a `SignalId` and bind it to a slot with `PROP_COLOR` or `PROP_OFFSET_X`:

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("anim/root");

struct AnimApp;

impl Application for AnimApp {
    type State = ValueState<u64>;
    type Message = u64;
    type Routes = SignalId;

    fn initial_state(&self) -> Self::State { ValueState(0) }

    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        setup.signal(0.0)
    }

    fn emit(&self, _state: &Self::State, signal: &Self::Routes, _scope: ScopeId, ui: &mut SlotWriter) {
        ui.container(KEY_ROOT, StyleId::DEFAULT, |_| {});
        ui.bind_prop(PropBinding::new(*signal, 0, PROP_COLOR, 0));
        ui.bind_prop(PropBinding::new(*signal, 0, PROP_OFFSET_X, 0));
    }

    fn reducer() -> Reducer<Self::State, Self::Message> {
        |state, delta, tx| {
            state.0 = state.0.saturating_add(delta);
            tx.changed(TopicId(1));
            Ok(())
        }
    }
}

fn main() -> Result<(), RuntimeError> {
    let mut runtime = AppRuntime::new(AnimApp, HeadlessHost::default())?;
    let signal = *runtime.routes();
    runtime.create_scope()?;
    runtime.rebuild_frame()?;
    let update = runtime.tick_signal(signal, 0.5)?;
    assert!(update.quads_changed > 0);
    Ok(())
}
```

## 6. Runtime Phase Machine (`7 + Idle`)

The scheduler advances strictly along legal edges (`Idle -> Dispatch -> Reduce -> Commit -> Emit -> Layout -> PaintAndSemantics -> Effects -> Idle`; presentation-only `tick_signal` jumps `Dispatch -> PaintAndSemantics -> Effects -> Idle`; no-op commits can short-circuit `Commit -> Effects -> Idle`). State mutations are restricted exclusively to `Phase::Reduce`. Violations trigger `KUI018`.
