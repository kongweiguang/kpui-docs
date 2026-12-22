<!-- @author kongweiguang -->
# Mental Model: Identity Reconciliation, Payload Banks & Phase Machine

Mastering KPUI—whether authoring Rust directly or steering an AI Coding Agent—comes down to three structural invariants: **persistent `NodeId` identity versus ephemeral `Slot` declarations**, **scope-owned payload arenas (`ScopePayloadBank`) with backing-content diffs**, and **an `Idle` + 7-active-phase non-reentrant scheduler governed by a unified `DirtyFlags` lattice**.

::: info Implementation Status
- **`v0.1` Compiled Contract Baseline**: Four orthogonal 64-bit handles (`ScopeId`, `NodeId`, `NodeKey`, `RowKey(NonZeroU64)`), 32-byte pure-integer `Slot` ABI, `Phase` / `PhaseGuard`, and `DirtyFlags` bitmask contracts.
- **`M1–M2` Engine Implementation Target**: Parent-local reconciler (`ReconcileKey`), `ScopePayloadBank` lifecycle retirement, transactional multi-store scheduler, and automated `DirtyFlags` classification.
:::

## 1. Why Persistent `NodeId` Is Never Ephemeral `Slot`

Many immediate-mode and flat-array UI toolkits conflate a widget's slice offset during the current frame with its live identity. Prepending a badge or sorting a list shifts every subsequent index, silently corrupting keyboard focus, active pointer capture, hover transitions, and animation bindings.

KPUI physically separates **emitted declarations** from **live node identity**:

| Dimension | Ephemeral `Slot` (32 Bytes) | Persistent `NodeId` (8 Bytes) |
| --- | --- | --- |
| **Owner** | Committed `SlotChunk` slice of a `ScopeId` inside `SlotPagePool` | Kernel `NodeArena` generational table |
| **Lifetime** | Re-emitted into a fresh staging chunk whenever its `ScopeId` is dirty | Survives across frames and sibling permutations; retired only on removal or kind mismatch |
| **Positional Semantics** | Slice index encodes traversal order for the current revision only | Low 32-bit `node_index` + high 32-bit non-zero `generation` |
| **ABA Protection** | Recycled wholesale with its owning `ChunkHandle` | Permanently retires the arena slot once `generation == u32::MAX` (never wraps); stale handles trigger `KUI010` |
| **Attached State** | Holds only `NodeKey`, `StyleId`, local `payload` index, and sibling links | Indexes `LayoutBox`, `StateMask`, focus/capture, `PropBinding`, and retained scene primitives |

### Four Orthogonal 64-Bit Identities

- **`ScopeId`**: Generational handle to an independently invalidated component scope or realized virtual row.
- **`NodeKey`**: Deterministic 64-bit FNV-1a key (`NodeKey::from_str("toolbar/save")`), required to be unique only among siblings sharing the same parent.
- **`RowKey(NonZeroU64)`**: Checked non-zero persistent domain primary key (`RowKey::new(id) -> Option<RowKey>`). Derived into a lossless sibling key via `NodeKey::from_row(row)`, eliminating both index-shift bugs and XOR-zero hash collisions.
- **`NodeId`**: Live node handle assigned by the reconciler after matching declarations against the prior committed tree.

## 2. Parent-Local Reconciliation: `ReconcileKey { scope, parent, key }`

A scope-flat `(ScopeId, NodeKey) -> NodeId` table is insufficient because two sibling buttons inside the same component legitimately emit children keyed `"icon"` and `"label"`. KPUI scopes reconciliation strictly to the live parent node:

```rust ignore
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct ReconcileKey {
    pub scope: ScopeId,
    pub parent: NodeId,
    pub key: NodeKey,
}
```

```mermaid
flowchart LR
    Emit["SlotWriter stages SlotChunk + ScopePayloadBank"] --> Check["Verify balanced stack (KUI016) & sibling uniqueness (KUI001)"]
    Check -->|Rejected| Rollback["Discard staged arena & retain last-good CommittedChunk"]
    Check -->|Valid| Match["Match siblings via ReconcileKey { scope, parent, key }"]
    Match --> Linear["Order preserved: linear prefix/suffix O(k) NodeId reuse"]
    Match --> Keyed["Order permuted: temporary keyed lookup preserving Focus & StateMask"]
    Linear --> Publish["Atomically publish CommittedChunk & detach removed nodes"]
    Keyed --> Publish
```

### Reconciliation Guarantees

1. **Transactional Duplicate-Key Rejection**: Duplicate sibling `NodeKey`s under the same `(scope, parent)` are never silently auto-salted (which would make identity order-dependent). The candidate emission is rejected transactionally with dual-source `KUI001` diagnostics, keeping the previous committed chunk live.
2. **Kind & Driver Compatibility**: A `NodeId` is reused only when `SlotKind` (and the registered `ComponentDriver` type for `SubScope` slots) matches. Replacing a text input with a button under the same key cleanly unmounts the old instance and allocates a fresh `NodeId`.
3. **Portable Mounted Scopes**: While regular nodes are parent-scoped, `kpui_dock` provides an explicit atomic reparenting transaction that moves an already mounted `ScopeId` across split panes without unmounting live editor or terminal state.

## 3. `ScopePayloadBank` & Backing-Content `ChunkDiff`

Because `Slot` is strictly 32 bytes of pure integers, `slot.payload: u32` stores a scope-local table index. Pushing 240Hz dynamic strings (such as `"Ln 128, Col 19"`) into an append-only global string interner would leak ~39.6 MiB per hour.

### Scope-Owned Payload Arenas

Every committed scope owns an immutable `CommittedChunk` bundle pairing its `Slot` slice with a `ScopePayloadBank`:

- **Compile-time literals** reference the static read-only catalog.
- **Dynamic formatted text, local action descriptors, and child `ScopeId` entries** reside in the scope's reusable UTF-8 and descriptor pages inside `ScopePayloadBank`. When a new revision is published or the scope unmounts, superseded payload pages are reclaimed as soon as their last frame consumer finishes.

### Preventing False `identical_skip` (`ChunkDiff`)

Two consecutive emissions can produce byte-for-byte identical `Slot` slices while their backing text changes:

- Previous revision: `slot.payload == 0` -> `ScopePayloadBank[0] = "Ln 128, Col 19"`
- Next revision: `slot.payload == 0` -> `ScopePayloadBank[0] = "Ln 129, Col 19"`

Comparing `&[Slot]` alone would falsely skip repainting. `ChunkDiff` compares **`Slot` records alongside canonical `ScopePayloadBank` bytes, `ActionBinding` route targets, and external resource revisions**.

## 4. `Idle` + 7 Active Phases in the Scheduler

Phase transitions are owned privately by the runtime scheduler (illegal transitions or prohibited callback re-entry emit `KUI018`). Execution alternates between the zero-wakeup `Idle` state and **seven active phases**:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Dispatch: OS input / timer / async mailbox wakeup
    Dispatch --> Reduce: Route decoded into typed Msg
    Reduce --> Commit: Validate & publish multi-store snapshot + dirty topics
    Commit --> Emit: DirtyFlags includes EMIT
    Commit --> Layout: Clean scopes, DirtyFlags includes MEASURE or PLACE
    Commit --> PaintAndSemantics: Paint, composite, or semantics-only update
    Emit --> Layout: Structural or geometry-affecting style delta
    Emit --> PaintAndSemantics: Paint-only payload delta or identical geometry
    Layout --> PaintAndSemantics: Constraints converged & shared edges snapped
    PaintAndSemantics --> Effects: Frame submitted & immutable OS snapshots updated
    Effects --> Reduce: Immediate synchronous message loop (max 4 rounds before KUI012)
    Effects --> Idle: Queues drained, return to 0-wakeup sleep
```

- **Callback Depth Isolation**: Synchronous Win32 callbacks (`WM_NCHITTEST`, `WM_IME_REQUEST`) arriving mid-frame read lock-free committed snapshots and enqueue input events into `DeferredPlatformQueue`, making `RefCell`-style double-borrow panics structurally impossible.

## 5. Centralized `DirtyFlags` Invalidation Lattice

Store reducers, palette switches, and 16-byte `PropBinding` fast paths all feed a single monotonic invalidation classifier `DirtyFlags(u32)`:

| Flag | Minimum Downstream Consequence | Typical Trigger |
| --- | --- | --- |
| `DirtyFlags::EMIT` | Re-emit and reconcile affected `ScopeId` | Subscribed `TopicId` mutation, local component state update |
| `DirtyFlags::MEASURE` | Re-run 5-pass intrinsic sizing and line wrapping | Font size, padding, or wrapped text content change |
| `DirtyFlags::PLACE` | Recompute local/world transforms | Flex redistribution, `PropBinding` translation/rotation |
| `DirtyFlags::SPATIAL` | Refresh spatial hit-testing and occlusion trees | Bounds movement, resize, affine transform change |
| `DirtyFlags::SEMANTICS` | Update UIA tree, IME caret anchor, popup attachment | Text edit, focus move, scroll or translation |
| `DirtyFlags::COMPOSITE` | Rebuild isolated layer plan (e.g. group opacity crossing `1.0`) | Group opacity `< 1.0`, rounded clip mask, blend mode |
| `DirtyFlags::PAINT` | Update resolved colors or scene primitive attributes | Palette swap, `StateMask` hover/active transition |
| `DirtyFlags::DAMAGE` | Union `expand(old_ink ∪ new_ink)` into non-overlapping dirty rects | Any visually observable pixel change |
| `DirtyFlags::RESOURCE` | Validate glyph atlas page generations and `ResourceLease`s | Newly rasterized glyph, D3D11 device recovery, external surface frame |

```rust
use kpui::kernel::{Phase, PhaseGuard};
use kpui::prelude::*;

const KEY_LIST: NodeKey = NodeKey::from_str("explorer/list");

/// Derives a collision-free sibling key from a checked non-zero domain ID without panic helpers.
pub fn derive_item_key(entity_id: u64) -> Option<NodeKey> {
    let row = RowKey::new(entity_id)?;
    Some(NodeKey::from_row(row))
}

pub fn check_idle_guard() -> bool {
    let guard = PhaseGuard::new();
    guard.current() == Phase::Idle && !guard.must_defer_platform_callback() && KEY_LIST.0 != 0
}

fn main() {
    assert!(derive_item_key(0).is_none());
    assert!(derive_item_key(42).is_some());
    assert!(check_idle_guard());
}
```

Continue to [Paged Slots & Phase-Guarded State](/en/core/slot-and-state) for the binary layout of `SlotPagePool` and generational `ActionBinding` routes.
