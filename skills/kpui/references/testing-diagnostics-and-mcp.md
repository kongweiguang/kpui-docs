<!-- @author kongweiguang -->
# Testing (`kpui_test`), Diagnostics (`KUI001`–`KUI025`) & Live `kpui_mcp`

Contents: Deterministic headless `TestHost` recipe, three equivalence oracles (`KUI015`), complete `KUI001`–`KUI025` diagnostic triage table, `--inspect-serve` setup, and all 7 `kpui_mcp` stdio tools.

## 1. Deterministic Headless Testing with `kpui_test::TestHost`

`kpui_test::TestHost` runs the real kernel, `PinnedPortableTextBackend`, mock platform host, and `ClockMode::Manual` deterministically in milliseconds—no window or screenshots required.

Key APIs:
- `TestConfig::new(Size<Px>)` / `default()` (`1280×800`, `1.0x`, `PinnedPortable`, `Manual`) + `with_viewport`, `with_scale_factor`, `with_text_profile`, `with_seed`.
- `TestApplication` trait: `type Snapshot: Clone + 'static`, `initialize`, `dispatch(&mut self, event: &TestEvent, cx: &mut TestContext<'_>)`, `restore_components`, `checkpoint(&self, &RuntimeView<'_>)`, `reconstruct(&Snapshot)`, `emit(&self, &ReadCtx, &mut SlotWriter)`, `on_commit(&mut self, &RuntimeView<'_>)`.
- `TestHost` methods:
  - `new(config, app)?`
  - `dispatch(event: TestEvent)? -> FrameReport` (helpers: `TestEvent::click(path)`, `ClockAdvanced`, `KeyInput`, `TextInput`, `ViewportChanged`, `ScaleFactorChanged`, `SignalTick`, `User`, etc.)
  - `settle(max_steps: u32)? -> SettleReport`
  - `advance_clock_ms(millis: u64)?`
  - `schedule_after_ms(delay_ms: u64)? -> TimerId`
  - `assert_lints() -> Result<(), DiagnosticReport>`
  - `assert_budget(Budget) -> Result<(), BudgetViolation>` (`with_max_emitted_scopes`, `with_max_measured_nodes`, `with_max_steady_alloc_bytes`, `with_max_stale_ids`)

```rust
use kpui::prelude::*;

#[derive(Clone, Debug)]
struct ClickApp(u64);

impl kpui_test::TestApplication for ClickApp {
    type Snapshot = u64;

    fn dispatch(
        &mut self,
        event: &kpui_test::TestEvent,
        _cx: &mut kpui_test::TestContext<'_>,
    ) -> Result<(), kpui_test::TestError> {
        if let kpui_test::TestEvent::User { value, .. } = event {
            self.0 = self.0.saturating_add(*value);
        }
        Ok(())
    }

    fn checkpoint(&self, _runtime: &kpui_test::RuntimeView<'_>) -> Self::Snapshot {
        self.0
    }

    fn reconstruct(snapshot: &Self::Snapshot) -> Result<Self, kpui_test::TestError> {
        Ok(Self(*snapshot))
    }

    fn emit(&self, _read: &ReadCtx, writer: &mut SlotWriter) {
        writer.text_fmt(
            NodeKey::from_str("demo/count"),
            format_args!("count={}", self.0),
        );
    }
}

fn main() -> Result<(), kpui_test::TestError> {
    let config = kpui_test::TestConfig::default();
    let mut host = kpui_test::TestHost::new(config, ClickApp(0))?;
    let _report = host.dispatch(kpui_test::TestEvent::User { kind: 1, value: 3 })?;
    let _ = host.settle(4)?;
    host.advance_clock_ms(16)?;
    assert_eq!(host.runtime().app().0, 3);
    assert!(host.assert_lints().is_ok());
    assert!(
        host.assert_budget(kpui_test::Budget::new().with_max_emitted_scopes(4))
            .is_ok()
    );
    Ok(())
}
```

### Three Equivalence Oracles (`KUI015`)

1. **Logical reconstruction**: discard incremental caches, reconstruct from authoritative `StoreState::checkpoint` via `reconstruct` (suppressing side effects), and compare canonical scopes/slots.
2. **Derived-state recomputation**: recompute layout, semantics, and compositing plans from scratch and diff against the live tree.
3. **Scalar reference raster**: compare fast-path pixels against pure-safe `kpui_renderer_cpu::kernel_scalar`.

## 2. Complete Diagnostic Reference (`KUI001`–`KUI025`)

| Code | `DiagCode` Variant | Severity | Root Cause & Fix |
| --- | --- | --- | --- |
| `KUI001` | `DuplicateSiblingKey` | Error | Duplicate `LocalNodeKey` under same `(ScopeId, parent)`. Use unique static `NodeKey` or `RowKey::new(id)`. |
| `KUI002` | `NonFiniteGeometry` | Error | `NaN`/`Inf`, negative size, or overflowed extent (`> 2^24 Px`). Validate floats and bounds before emitting. |
| `KUI003` | `UnexpectedOverflow` | Warning | Child exceeds non-scroll parent (`> 0.5 px`). Adjust constraints, flex sizing, or use `DisplayMode::Scroll`. |
| `KUI004` | `UnintentionalTextClip` | Warning | Text clipped without ellipsis/scroll. Check `Arc<ParagraphLayout>` width and `ink_bounds` padding. |
| `KUI005` | `EmptyInteractiveHitbox` | Error | Interactive control has `<= 0` hit area after clip/occlusion. Fix sizing or stacking order. |
| `KUI006` | `OverlappingHitboxes` | Warning | Ambiguous overlapping interactive hitboxes. Separate siblings or add explicit modal/overlay blocking. |
| `KUI007` | `UndersizedHitTarget` | Warning | Hit target smaller than minimum policy (`20×20 px` default). Add padding/min size. |
| `KUI008` | `MissingAccessibleName` | Error | Interactive/focusable node lacks role or label. Provide accessible name (e.g., `IconButton::new(icon, label)`). |
| `KUI009` | `UnreachableFocusTarget` | Error | Focusable control cannot be reached via keyboard nav. Register in `FocusNavigator` / fix `FocusTrap`. |
| `KUI010` | `StaleGenerationalHandle` | Error | Expired or foreign-registry `ScopeId`/`NodeId`/`RouteId`/`SignalId`. Never cache raw IDs across unmounts/registries. |
| `KUI011` | `LayoutConvergenceFailure` | Error | Layout dependency cycle or non-converging constraint feedback. Break circular sizing or check custom `LayoutAlgorithm`. |
| `KUI012` | `IdleWakeupLeak` | Error | Idle window keeps waking or immediate effects exceed 4 rounds. Stop scheduling redundant wakeups/effects. |
| `KUI013` | `ExcessiveScopeRebuild` | PerfWarning | Single scope `> 512` slots or local change rebuilt `> 50%` scopes. Split into child `ComponentDriver` scopes and declare `tx.changed`. |
| `KUI014` | `UnboundedVirtualScan` | PerfWarning | Virtual list probed `> 3× (visible + overscan)` rows. Use `VirtualIndex` + `realize_viewport`. |
| `KUI015` | `IncrementalDivergence` | Error | Incremental state/frame diverged from an equivalence oracle. Check `ChunkDiff`, `StoreState`, or dirty flags. |
| `KUI016` | `UnbalancedEmission` | Error | Mismatched `begin_*` / `end()` on `SlotWriter`. Prefer closure-scoped `container` / `row`. |
| `KUI017` | `ResourceCapacityExhausted` | Error | Slot, `ScopePayloadBank`, depth, or text budget (`768 KiB` / `256 KiB`) hit. Split scopes or bound payloads. |
| `KUI018` | `IllegalPhaseTransition` | Error | State mutation outside `Phase::Reduce` or illegal re-entry. Route writes through `Reducer` / `Tx`. |
| `KUI019` | `MissingDependencyDeclaration` | Error | Missing `tx.changed(TopicId)` or mismatched revision. Annotate every mutable reducer branch. |
| `KUI020` | `InvalidResourceResidency` | Error | Expired/foreign `ResourceLease` or evicted atlas page. Pin per glyph during `RenderBackend::prepare`. |
| `KUI021` | `RenderOrderingViolation` | Error | Reordering crossed a compositing barrier (opacity layer, nested clip, pass, surface). Keep explicit `RenderOp` barriers. |
| `KUI022` | `InvalidTextRangeOrIme` | Error | Invalid UTF-8/UTF-16 range, split surrogate, or stale `ImeSessionId`. Use `validate_utf16_range` and session guards. |
| `KUI023` | `InvalidVirtualListDelta` | Error | Non-contiguous `RowChange` revision or out-of-bounds edit. Advance revisions monotonically; use post-removal `Move.to`. |
| `KUI024` | `PluginProtocolRejection` | Error | `SpecChunk v1` length/flag/topology/depth/`CapabilityPolicy` failure. Fix plugin encoder; never bypass `validate_spec_chunk`. |
| `KUI025` | `PlatformCapabilityFailure` | Error | OS window/popup or render backend capability / device-loss failure. Call `recover()` or fall back cleanly. |

## 3. Live Window Inspection & `kpui_mcp`

Wire inspection into an app behind `kpui/inspect` (which automatically enables `diagnostics`):
- Check `kpui::inspect_bridge::inspect_enabled()` and pass the runtime + action dispatcher into `kpui::inspect_bridge::serve_from_runtime(runtime, |rt, scope, slot, action| { ... })`.

```powershell
# Terminal 1: launch app with authenticated loopback endpoint
cargo run -p hello_counter --features kpui/inspect -- --inspect-serve
# Reads JSON discovery line from stdout containing addr and 64-hex token

# Terminal 2: attach standalone stdio MCP sidecar
cargo run -p kpui_mcp -- --stdio --addr 127.0.0.1:PORT --token HEX64_TOKEN
# (Also accepts KPUI_INSPECT_ADDR and KPUI_INSPECT_TOKEN env vars)
```

### All 7 `kpui_mcp` Tools

| Tool | Required Args | Optional Args | Purpose |
| --- | --- | --- | --- |
| `ui_snapshot` | *(none)* | *(none)* | Return current redacted semantic tree |
| `ui_diff` | `since: u64` | *(none)* | Return semantic delta or full reset if revision expired |
| `ui_find` | `query: string` | `role?: string`, `limit?: usize` | Search redacted semantic nodes by text and role |
| `ui_act` | `node_id: u64`, `action: string` | `expected_revision?: u64` | Dispatch an action with optional optimistic revision guard |
| `ui_lint` | *(none)* | *(none)* | Return current structured `KUI001`–`KUI025` diagnostics |
| `ui_explain` | `node_id: u64` | *(none)* | Explain one live node and its related diagnostics |
| `ui_perf` | *(none)* | *(none)* | Return live frame and retained history counters |

**Security**: `kpui_inspect` binds to loopback only, enforces a 64-hex-character `SessionToken`, and automatically redacts sensitive inputs (`InputFlags::SENSITIVE`) as `"[REDACTED]"`.
