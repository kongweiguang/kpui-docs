<!-- @author kongweiguang -->
# Paged Slots, Generational Routes & Phase-Guarded State

`kpui_types` and `kpui_kernel` form KPUI's zero-third-party-dependency deterministic core. This chapter details collision-free and ABA-safe 64-bit identities, the 32-byte pure-integer `SlotPagePool`, 16-byte generational `ActionBinding` routing, and multi-store transactions backed by `StoreState` checkpoint/rollback under `PhaseGuard`.

::: info Implementation Status
- **M1 + M2 implemented** (compatible baseline `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`): `SlotPagePool`, `ScopePayloadBank`, `PhaseGuard`, explicit `StoreState` checkpoint/rollback, the shared `AppRuntime`, and five-pass layout.
- **M2 implemented**: `DirectWrite` and `PinnedPortable` share `Arc<ParagraphLayout>`; the Win32 + DirectComposition host, D3D11 AOT `.cso` backend, and `WP-29a` `kernel_scalar` reference rasterizer are active.
- **WP-07a implemented**: `TestHost` and KUI015 Oracle 1; `WP-15` added `hello_counter`, `stress_10k_240hz`, and PE, heap, zero-allocation, and latency gates.
- **Still planned**: `WP-07b` full three-oracle verification; M3 `TextSession` IME and B+Tree `VirtualIndex`; M5 `WP-29b` SIMD CPU and the WARP fast path.
:::

## 1. Four 64-Bit Identities with Collision & ABA Guarantees

| Identity | Representation (8 Bytes `Copy`) | Safety Invariant |
| --- | --- | --- |
| `ScopeId` | 32-bit `index` + 32-bit `NonZeroU32` generation | `0` is the undefined sentinel (`is_defined()`; actual liveness belongs to the owning `Registry` / arena). **Slots retire permanently when `generation == u32::MAX`** instead of wrapping, eliminating 240Hz long-uptime ABA resurrection |
| `NodeId` | 32-bit `index` + 32-bit `NonZeroU32` generation | Live node handle in `NodeArena`; permanently retires at `u32::MAX` and rejects expired accesses in O(1) with `KUI010` |
| `RowKey` | `RowKey(NonZeroU64)` | Checked `RowKey::new(u64) -> Option<Self>` domain entity primary key; never zero and never a transient viewport row index |
| `NodeKey` | Deterministic 64-bit FNV-1a / injective permutation | `const fn from_str` for compile-time constants; `NodeKey::from_row(row: RowKey)` uses a **lossless tagged injective permutation** separated from named keys, eliminating XOR-zero collisions |

## 2. 32-Byte Pure-Integer `Slot` & `SlotPagePool` Size Classes

Every `Slot` occupies exactly **32 Bytes** (half a 64B cache line) with zero floats (avoiding `NaN != NaN` and `-0.0`), zero heap pointers, and zero uninitialized padding:

```rust ignore
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Slot {
    pub key: NodeKey,          // 8 B: Parent-local stable sibling key
    pub style: StyleId,        // 4 B: Tier-1 StyleTable flyweight ID
    pub payload: u32,          // 4 B: ScopePayloadBank local index
    pub first_child: u32,      // 4 B: Local child slot index (u32::MAX = none)
    pub next_sibling: u32,     // 4 B: Local sibling slot index (u32::MAX = none)
    pub binding: u32,          // 4 B: Local binding descriptor index
    pub kind: u16,             // 2 B: SlotKind discriminant
    pub flags: u16,            // 2 B: Bit flags
}
const _: () = assert!(core::mem::size_of::<Slot>() == 32);
```

### Regular Pages & Dedicated Oversize Contiguous Storage

Internal chunk descriptors isolate each scope's contiguous slice so child scope mutations never shift parent or sibling offsets:

| Requested Slots | Allocation Strategy | Gate & Runtime Behavior |
| --- | --- | --- |
| `0` | Empty sentinel handle | `0 B` allocated |
| `1..=256` | Power-of-two size classes inside `64 KiB` pages (`2,048` slots/page) | O(1) free-list reuse, 0 steady-state `malloc/free` |
| `257..=2,048` | Larger contiguous page classes | Emits `KUI013` granularity warning if localized edits re-emit `> 512` slots |
| `2,049..=65,535` | Dedicated pooled contiguous oversize block (supporting 4,096-node plugin scopes) | Preserves flat slice diffing with enforced high-water reclamation |
| `> 65,535` | Structured capacity error (`KUI017`) | Atomically rolls back candidate emission and retains last-good chunk |

During double-buffered emission, `SlotWriter` writes into staged slot and `ScopePayloadBank` allocations. Any unbalanced `begin`/`end` (`KUI016`), duplicate sibling key (`KUI001`), or capacity failure (`KUI017`) rolls back staged slots, dynamic strings, child mounts, and subscriptions atomically.

## 3. 16-Byte Closure-Free Routing: `ActionBinding { route: RouteId, payload: u64 }`

Storing `(ActionId, u32 owner_generation)` without an owner index and registry ownership validation allows distinct owners at the same generation to collide. KPUI preserves the **16-byte** footprint using an independently generational 64-bit `RouteId` paired with `ActionPayload::encode` and checked `decode`:

```rust ignore
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct RouteId(u64); // 32-bit route_index + 32-bit independent NonZero generation

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ActionBinding {
    pub route: RouteId,  // 8 B: Generational handle into kernel RouteArena
    pub payload: u64,    // 8 B: Inline 64-bit payload (ActionPayload::encode / checked decode)
}
const _: () = assert!(core::mem::size_of::<ActionBinding>() == 16);
```

- `RouteArena` validates owning `Registry` identity, target `ScopeId` or `DomainId`, typed message decoder `fn(P) -> M`, and independent route slot generations (retiring permanently at `u32::MAX`). Unmounting a scope retires its `RouteId` entries immediately so delayed clicks never strike a recycled component (`KUI010`).
- Similarly, 16-byte `PropBinding` records validate both signal-source and target-node generations while routing consequences through the unified `DirtyFlags` lattice.

## 4. `StoreState` Checkpoint/Rollback, `ComponentDriver` & `PhaseGuard`

```mermaid
flowchart LR
    Input["Dispatch: Verify Registry/RouteId & Decode Msg"] --> Reduce["Reduce: StoreState Checkpoint / Reversible Journal"]
    Reduce -->|ReduceError or Sibling Mount Failure| Abort["StoreState::rollback Restores State & Drops Effects"]
    Reduce -->|Ok| Commit["Commit: Publish Immutable Projections & Advance Domain Revision"]
    Commit --> Sub["Invalidate (DomainId, TopicId) Subscribers (All Domain Subscribers if Undeclared)"]
    Sub --> Pipe["Emit -> Layout -> PaintAndSemantics -> Effects"]
```

1. **Explicit `StoreState` Checkpoint/Rollback Contract**:
   - An unconstrained `&mut S` reducer cannot roll back mutations if it returns `Err(ReduceError)` halfway through—or if `on_props_changed` mutates an existing child component before a later sibling's `mount` fails.
   - Both `Registry::domain` stores and `ComponentDriver::State` therefore require **`StoreState`** checkpoint/rollback capability (using lightweight `Clone` snapshots by default or persistent-root / reversible-journal adapters for multi-megabyte editor documents). Failed transactions restore pre-transaction state atomically and discard queued `Effect`s, while `KUI015` Equivalence Oracle 1 reconstructs component state deterministically with external effects suppressed.
2. **Complete Typed `ComponentDriver` Lifecycle**:
   - `ComponentDriver` freezes **`type Props: PartialEq + 'static; type State: StoreState; type Msg: 'static;`** across all seven lifecycle hooks: `mount`, `on_props_changed` (incremental props reconciliation when `new_props != old_props`), `update`, `emit`, `paint_scene` (optional retained custom scene primitives), `ime_cursor_area` (optional synchronous IME exclusion rect), and `unmount`.
3. **Domain-Qualified `(DomainId, TopicId)` Subscriptions & Conservative Full-Domain Fallback**:
   - `ReadCtx` records `(DomainId, TopicId)` pairs so two stores both using `TopicId(7)` never alias.
   - Explicit `tx.changed(TOPIC_X)` invalidates subscribers of `(domain, TOPIC_X)` and `(domain, TopicId::ALL)`. **When a mutable transaction declares no narrow topic, `Commit` invalidates every subscriber of that domain** (both narrow and `TopicId::ALL` subscribers), making stale UI from forgotten notifications impossible. Reverse subscription edge lists detach unmounted scopes in `O(deg(scope))`.
4. **Private Scheduler Transitions**: The runtime scheduler privately owns transitions across `Idle` and all 7 active phases (including `Commit -> Reduce`, `Commit -> Layout`, and bounded `Effects -> Reduce` loops) while tracking native callback depth independently.

## 5. `v0.1` Slot ABI & Backing-Payload Equality Example (Compiles Today)

This standalone example imports the public `ACTION_BINDING_BYTES` constant to verify the 32-byte `Slot` ABI and the internal 16-byte `ActionBinding` ABI, then checks `StagedChunk::is_identical_to` comparing `ScopePayloadBank` dynamic UTF-8 content alongside raw `Slot` integers:

```rust
use kpui::kernel::ACTION_BINDING_BYTES;
use kpui::prelude::*;

const KEY_BAR: NodeKey = NodeKey::from_str("status/bar");
const KEY_POS: NodeKey = NodeKey::from_str("status/cursor_pos");

fn emit_status_chunk(line: u32, col: u32) -> Option<kpui::kernel::StagedChunk> {
    let row = RowKey::new(u64::from(line))?;
    let _ = NodeKey::from_row(row);

    let mut ui = SlotWriter::new();
    ui.container(KEY_BAR, StyleId::DEFAULT, |ui| {
        ui.text_fmt(KEY_POS, format_args!("Ln {line}, Col {col}"));
    });
    ui.finish().ok()
}

fn main() {
    assert_eq!(core::mem::size_of::<Slot>(), 32);
    assert_eq!(ACTION_BINDING_BYTES, 16);

    let Some(frame_a) = emit_status_chunk(128, 19) else {
        return;
    };
    let Some(frame_b) = emit_status_chunk(128, 19) else {
        return;
    };
    let Some(frame_c) = emit_status_chunk(129, 19) else {
        return;
    };

    // Raw 32B Slot slices match, yet ScopePayloadBank text changed from Ln 128 to Ln 129
    assert_eq!(frame_a.slots(), frame_c.slots());
    assert!(frame_a.is_identical_to(&frame_b));
    assert!(!frame_a.is_identical_to(&frame_c));
}
```
