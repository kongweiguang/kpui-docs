<!-- @author kongweiguang -->
# Testing & Diagnostics

With **`kpui_test::TestHost`**, you don't need to spawn windows or eyeball screenshots to catch UI bugs. Tests run headlessly in milliseconds and report structured **`KUI001–KUI025`** diagnostics pointing straight to the source site.

## 1. Three Pillars of Deterministic Testing

- **Manual logical clock (`ClockMode::Manual`)**: timers and animations only advance when you call `host.advance_clock_ms(16)`.
- **Portable deterministic text (`TextProfile::PinnedPortable`)**: bit-identical line breaks and metrics across Windows, Linux, and macOS.
- **Same kernel as desktop**: runs the real reconciliation, transaction, layout, and diagnostic logic.

### Core `TestHost` API

| Method | Purpose |
| --- | --- |
| `TestHost::new(config, app)` | Create a deterministic headless host |
| `host.dispatch(event)` | Dispatch pointer/key/scroll events and return `FrameReport` |
| `host.settle(max_steps)` | Drain immediate effects with loop protection |
| `host.advance_clock_ms(ms)` | Advance logical time for timers and animations |
| `host.assert_lints()` | Run geometry, clipping, overlap, and accessibility checks |
| `host.assert_budget(budget)` | Assert frame time, allocation, and memory limits |

### Equivalence Oracles (`KUI015`)

1. **Logical reconstruction**: discard incremental caches and rebuild from authoritative `StoreState` without replaying effects.
2. **Derived-state recomputation**: recompute layout, semantics, and compositing plans and diff against the live tree.
3. **Reference raster equivalence**: compare fast-path pixels against the pure-safe scalar rasterizer `kernel_scalar`.

## 2. Diagnostic Reference (`KUI001–KUI025`)

| Code | Severity | Meaning |
| --- | --- | --- |
| `KUI001` | Error | Duplicate sibling `NodeKey` under the same parent (candidate chunk rejected) |
| `KUI002` | Error | Non-finite (`NaN` / `Inf`), negative, or overflowed geometry/transform |
| `KUI003` | Warning | Unintended child overflow in a non-scroll container (`> 0.5 px`) |
| `KUI004` | Warning | Unexpected text clipping without ellipsis or scrolling |
| `KUI005` | Error | Interactive control has `<= 0` effective hit area after clipping/occlusion |
| `KUI006` | Warning | Overlapping sibling interactive hitboxes |
| `KUI007` | Warning | Hit target smaller than policy minimum (`20×20 px` default) |
| `KUI008` | Error | Interactive/focusable node missing semantic role or accessible name |
| `KUI009` | Error | Enabled focusable control unreachable via keyboard focus navigation |
| `KUI010` | Error | Access/dispatch targeting an expired generational handle |
| `KUI011` | Error | Layout dependency cycle or non-converging constraint feedback |
| `KUI012` | Error | Idle wakeup leak or immediate-effect loop exceeding 4 rounds |
| `KUI013` | PerfWarning | Oversized local scope re-emission (`> 512` slots or `> 50%` scopes) |
| `KUI014` | PerfWarning | Virtual list probing beyond `3 × (visible + overscan)` rows |
| `KUI015` | Error | Incremental runtime diverged from an equivalence oracle |
| `KUI016` | Error | Unbalanced `SlotWriter` `begin` / `end` stack |
| `KUI017` | Error | Slot, payload bank, tree depth, or arena capacity exhausted |
| `KUI018` | Error | Illegal phase transition or prohibited callback re-entry |
| `KUI019` | Error | Missing dependency declaration or mismatched revision |
| `KUI020` | Error | Invalid GPU/atlas residency or `ResourceLease` lifetime violation |
| `KUI021` | Error | `RenderOp` ordering or compositing barrier violation |
| `KUI022` | Error | Invalid UTF-8/UTF-16 range or stale `ImeSessionId` |
| `KUI023` | Error | Invalid virtual `RowChange` delta or non-contiguous revision |
| `KUI024` | Error | `SpecChunk v1` wire format, limit, or `CapabilityPolicy` violation |
| `KUI025` | Error | Platform host or rendering backend capability / device-recovery failure |

Next: [Rendering & Performance](/en/reference/rendering-and-performance/).
