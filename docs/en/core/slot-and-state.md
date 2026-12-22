<!-- @author kongweiguang -->
# Paged Slots & Phase-Guarded State

`kpui_types` and `kpui_kernel` form the zero-dependency deterministic runtime core.

## Four Orthogonal 64-bit Identities

- `ScopeId`: Generational handle to a mounted incremental component scope.
- `NodeId`: Generational physical storage slot (`KUI010` rejects stale handles in `O(1)`).
- `NodeKey`: Deterministic 64-bit FNV-1a sibling key (`const fn` friendly).
- `RowKey`: Persistent domain entity primary key surviving sort, filter, and insertion.

## 32-Byte Pure-Integer `Slot` & Seven-Phase `PhaseGuard`

Each `Slot` occupies exactly 32 bytes (half a 64B cache line) with zero floats, zero heap pointers, and zero padding bytes. Runtime execution advances strictly through `Idle -> Dispatch -> Reduce -> Commit -> Emit -> Layout -> PaintAndSemantics -> Effects`, deferring synchronous OS callbacks during protected phases to eliminate re-entrant borrow panics.
