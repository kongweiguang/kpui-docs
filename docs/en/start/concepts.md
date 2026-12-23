<!-- @author kongweiguang -->
# Core Concepts

Four ideas cover almost everything you need to build complex desktop UIs with KPUI:

1. **Lifetime-free `SlotWriter`**: declare views like ordinary functions
2. **Stable identities (`NodeKey` / `RowKey` / `NodeId`)**: insertions and reordering preserve focus
3. **Closure-free typed `Route` bindings**: zero heap allocations and automatic stale-event protection
4. **Unidirectional phase scheduler & `DirtyFlags`**: recompute only what changed, never re-enter

## 1. Declarations vs Live Nodes

Many frameworks identify controls by their current array index. Insert an icon at the start of a toolbar and every sibling shifts—breaking focus, hover, and animations.

KPUI separates declarations from live nodes:

| Concept | Size | Responsibility |
| --- | --- | --- |
| **`Slot`** | 32 Bytes | Pure-integer declaration describing kind, style, payload index, and tree links |
| **`NodeKey`** | 8 Bytes | Stable sibling key under a parent (`NodeKey::from_str("toolbar/save")`) |
| **`RowKey`** | 8 Bytes | Non-zero persistent business key (`RowKey::new(id)`) for lists and trees |
| **`NodeId`** | 8 Bytes | Generational handle for a live node; invalidated immediately on unmount |
| **`ScopeId`** | 8 Bytes | Minimum unit of incremental re-emission (a component or virtualized row) |

Duplicate sibling `NodeKey` values under the same parent are never silently salted—KPUI rejects the candidate chunk and emits `KUI001` with both source sites while keeping the previous valid frame intact.

## 2. Why Not `Box<dyn Fn>` Closures?

Allocating one closure per row across thousands of items creates heap churn and lifetime friction. KPUI uses a **16-byte `ActionBinding`**:

- Register a pure decoder once in `Application::register` via `setup.route(decoder)` to receive a `Route<P>`;
- Emit `writer.on_click(route.bind(item_id))` with zero closure capture and zero heap allocation;
- Each route carries its own generation and registry check, so delayed clicks on unmounted components are rejected in O(1).

## 3. Unidirectional Phase Cycle

A single scheduler owns phase transitions between `Idle` and seven active phases:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Dispatch: Input / Timer / Async receipt
    Dispatch --> Reduce: Decode typed Message
    Reduce --> Commit: Commit tx (roll back on error)
    Commit --> Emit: Dirty scopes need re-emission
    Commit --> Layout: Geometry only
    Commit --> PaintAndSemantics: Paint or semantics only
    Emit --> Layout: Structure or sizing changed
    Emit --> PaintAndSemantics: Content or paint only
    Layout --> PaintAndSemantics: Converged & snapped
    PaintAndSemantics --> Effects: Present frame & publish snapshot
    Effects --> Reduce: Immediate follow-up (max 4 rounds)
    Effects --> Idle: Queue drained, sleep with 0 wakeups
```

If Windows delivers a synchronous callback (`WM_NCHITTEST` or IME query) mid-frame, the host reads the previous immutable snapshot lock-free and queues incoming events—eliminating `RefCell` double-borrow panics.

## 4. `DirtyFlags`: Minimum Work per Change

State updates, theme swaps, and animation signals all map into one monotonic `DirtyFlags` lattice:

| Flag | Minimal work triggered | Typical source |
| --- | --- | --- |
| `EMIT` | Re-run `emit` & reconcile dirty scopes | Subscribed domain/topic change |
| `MEASURE` | Recompute intrinsic sizes & wrapping | Font size, padding, wrapping text |
| `PLACE` | Update positions & transforms | Translation animation, splitter drag |
| `SPATIAL` | Refresh hit-test & occlusion index | Node movement or resize |
| `SEMANTICS` | Refresh UIA tree, focus & IME anchor | Text edits, focus changes |
| `COMPOSITE` | Rebuild offscreen isolation layers | Group opacity, clip mask change |
| `PAINT` | Patch or rebuild draw instances | Color, hover state change |
| `DAMAGE` | Merge physical pixel damage rects | Any visible pixel change |

## 5. Example: Stable Keys & Content-Aware Diffing

```rust
use kpui::prelude::*;

const KEY_BAR: NodeKey = NodeKey::from_str("status/bar");
const KEY_POS: NodeKey = NodeKey::from_str("status/cursor");

fn build_status(line: u64, col: u32) -> Option<kpui::kernel::StagedChunk> {
    let row = RowKey::new(line)?;
    let _row_key = NodeKey::from_row(row);

    let mut ui = SlotWriter::new();
    ui.container(KEY_BAR, StyleId::DEFAULT, |ui| {
        ui.text_fmt(KEY_POS, format_args!("Ln {line}, Col {col}"));
    });
    ui.finish().ok()
}

fn main() {
    let Some(a) = build_status(10, 1) else { return };
    let Some(b) = build_status(10, 2) else { return };
    assert_eq!(core::mem::size_of::<Slot>(), 32);
    assert!(!a.is_identical_to(&b));
}
```

> Even when two frames share identical 32-byte `Slot` values, KPUI compares the backing payload bytes too, so `"Col 1" -> "Col 2"` is never skipped.

Next: [Views, Events & State](/en/ui/views-and-state/).
