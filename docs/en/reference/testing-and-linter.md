<!-- @author kongweiguang -->
# Deterministic `TestHost`, Three Oracles & `KUI001–KUI025` Linter

When AI Coding Agents author native UI, manually launching desktop windows or feeding screenshots to vision models is slow, expensive, and flaky. KPUI turns clipped text, zero-area hitboxes, unreachable focus rings, stale generational handles, and incremental cache drift into **millisecond headless unit-test diagnostics (`KUI001–KUI025`) with exact `file:line` causal attribution**.

::: info Implementation Status
- **`v0.1` Compiled Contract Baseline**: `kpui_diagnostics` (`DiagCode` taxonomy & frozen default severities, `#[track_caller]` `SourceSite::capture()`, zero-`serde` `Diagnostic` JSON exporter) and `kpui_test` (`TestConfig`, `ClockMode`, `Budget` contracts).
- **`M1–M3 / M5` Engine Implementation Target**: Full `TestHost` deterministic runtime driver (`dispatch`, `settle`, `advance_clock_ms`), automated `KUI001–KUI025` analyzers, **`WP-29a`** scalar reference rasterizer feeding **`WP-07b`**'s three `KUI015` Equivalence Oracles, and `kpui_inspect` + 7-tool `kpui_mcp` live inspection sidecar.
:::

## 1. Three Deterministic Pillars of `kpui_test::TestHost`

1. **Manual Logical Clock (`ClockMode::Manual`)**: Time advances exclusively via explicit `host.advance_clock_ms(16)` calls, eliminating timer races, chord-timeout flakiness, and animation jitter.
2. **Pinned Portable Typography (`TextProfile::PinnedPortable`)**: Uses a pinned font manifest and deterministic `Q6` (`1/64 px`) shaping/line-breaking so Windows workstations and headless Linux CI containers compute identical paragraph geometry.
3. **Shared Production Scheduler**: `TestHost` drives the exact same `kpui` transaction, reconciliation, layout, and scene pipeline used on desktop, swapping only the outer platform and rasterizer seams.

## 2. The Three Independent `KUI015` Equivalence Oracles (`WP-29a -> WP-07b`)

Rebuilding a shadow world from domain `Store`s alone cannot validate a multi-domain UI runtime—it would drop component-local `ComponentDriver::State`, virtual-list `ScrollAnchor`s, focus and pointer capture, active `TextSession` IME preedit state, and `PropBinding` signal values. Furthermore, two equivalent runtimes can legitimately assign different physical `NodeId` indices, page handles, or batch schedules.

KPUI defines **three independent `KUI015` Equivalence Oracles** (scheduling `WP-29a`'s `kernel_scalar` reference rasterizer ahead of `WP-07b` so the acceptance graph is 100% acyclic):

```mermaid
flowchart TD
    Live["Live Incremental Runtime After Randomized Event Stream"]
    Live --> O1["Oracle 1: Logical Reconstruction (StoreState Snapshots, External Effects Suppressed)"]
    Live --> O2["Oracle 2: Derived-State Recomputation (Flush Layout/Text/Scene Caches)"]
    Live --> O3["Oracle 3: Scalar Reference Rendering Equivalence (WP-29a kernel_scalar Ground Truth)"]
    O1 --> Pass["100% Agreement -> Zero Incremental Cache Drift"]
    O2 --> Pass
    O3 --> Pass
```

| Oracle | Verification Protocol | Bugs Caught |
| --- | --- | --- |
| **Oracle 1 · Logical Reconstruction** | Captures an authoritative snapshot via **`StoreState`** across domain stores and `ComponentDriver::State` (plus focus/capture, scroll anchors, `TextSession`, signals, clock, viewport/DPI), reconstructs from scratch with external `Effect`s suppressed, and compares canonical paths, `ScopePayloadBank` bytes, bindings, and semantics | Missing `(DomainId, TopicId)` notifications, false `identical_skip` payload bugs, sibling-permutation reconciliation mismatches |
| **Oracle 2 · Derived-State Recomputation** | Retains live authoritative nodes and component states, discards all derived caches (`LayoutMemo`/`LayoutStore`, `ParagraphLayout` LRU, `SceneStore`, `BoundsTree`), recomputes derived outputs, and compares layout boxes within `<= 1e-3 px` plus `kpui_scene::FramePlan` | Over-aggressive `LayoutMemo` firewall pruning, stale wrapped-text or inline-directory `VirtualIndex` height overrides |
| **Oracle 3 · Scalar Reference Rendering Equivalence** | Compares optimized `BoundsTree` out-of-order GPU/SIMD batch rendering and dirty-rect scissors against strict painter-order **`WP-29a` `kpui_renderer_cpu::kernel_scalar`** reference rendering under `PinnedPortable` fonts | Reordering across `RenderOp` barriers, missing group-opacity layer isolation, stale glyph UVs after atlas page eviction |

## 3. Complete `KUI001–KUI025` Diagnostic Taxonomy

Default severities match `kpui_diagnostics::DiagCode::default_severity` **1:1**:
- **`Error` (19 codes)**: `KUI001, KUI002, KUI005, KUI008, KUI009, KUI010, KUI011, KUI012, KUI015..=KUI025`
- **`Warning` (4 codes)**: `KUI003, KUI004, KUI006, KUI007`
- **`PerfWarning` (2 codes)**: `KUI013, KUI014`

### A. Geometry, Interaction, Accessibility & Equivalence (`KUI001` – `KUI015`)

| Code | Severity | Trigger Condition & Valid Exemptions |
| --- | --- | --- |
| `KUI001` | `Error` | Duplicate sibling `NodeKey` under the same `(ScopeId, parent NodeId)` (reports both conflicting call sites and rolls back the candidate chunk) |
| `KUI002` | `Error` | `NaN`, `Inf`, overflowed boundaries, or negative dimensions in styles, intermediate constraints, `LayoutBox`, or transforms |
| `KUI003` | `Warning` | Child bounds exceed non-scrolling parent clip by `> 0.5 px` in common transformed space (exempts `Scroll`, `Overlay`, active collapse transitions) |
| `KUI004` | `Warning` | Unexpected text `advance_bounds` or `ink_bounds` clipping without declared `Ellipsis` or intentional horizontal scroll |
| `KUI005` | `Error` | Visible enabled interactive control has `<= 0.0` effective hit area after ancestor clips and input-blocking overlays |
| `KUI006` | `Warning` | Ambiguous hit-routing overlap between sibling interactive controls (`O(N log N + K)` sweep-line with bounded diagnostic cap) |
| `KUI007` | `Warning` | Effective hit target smaller than policy minimum (`20x20 px` compact desktop default after `hit_slop`, clipping, and scale) |
| `KUI008` | `Error` | Focusable or clickable control lacks a computed accessible name or semantic role |
| `KUI009` | `Error` | Visible enabled focusable control unreachable via keyboard focus traversal (supports roving focus, modal traps, virtualized widgets) |
| `KUI010` | `Error` | Access or dispatch targeting an expired generational handle (records handle kind, index, expected vs observed generation, and `RouteId`) |
| `KUI011` | `Error` | True layout measurement cycle or non-converging scrollbar feedback (distinguished from piecewise-linear water-filling breakpoint solving) |
| `KUI012` | `Error` | Continuing internal scheduler wakeups on an idle window, or immediate synchronous `Effects -> Reduce` loops exceeding 4 rounds |
| `KUI013` | `PerfWarning` | Localized interaction re-emits `> 512` slots in one `Scope` or invalidates `> 50%` of mounted window scopes (when `>= 16` scopes mounted) |
| `KUI014` | `PerfWarning` | Virtual list/tree probes `RowSource`, realizes rows, or measures beyond `3 × (visible + overscan)` rows in a single frame |
| `KUI015` | `Error` | Incremental runtime state diverges from any of the three Equivalence Oracles (includes first canonical mismatch and replay seed) |

### B. Transactions, Resource Leases & Sandboxed Protocols (`KUI016` – `KUI025`)

| Code | Severity | Trigger Condition |
| --- | --- | --- |
| `KUI016` | `Error` | Unbalanced `SlotWriter` container stack (missing or extra `end()`) causing candidate chunk rejection |
| `KUI017` | `Error` | Exhausted slot, `ScopePayloadBank`, tree depth, or generational arena capacity |
| `KUI018` | `Error` | Illegal `PhaseGuard` phase transition or prohibited callback re-entry |
| `KUI019` | `Error` | Missing dependency declaration or discontinuous store/resource `Revision` |
| `KUI020` | `Error` | Stale atlas/GPU residency generation or non-`Clone` `ResourceLease` ledger/fence lifetime violation |
| `KUI021` | `Error` | `RenderOp` ordering violation or illegal batch reordering across a compositing barrier |
| `KUI022` | `Error` | Invalid UTF-8/UTF-16 range or stale `ime_session_id` IME notification |
| `KUI023` | `Error` | Invalid `VirtualIndex` / post-removal `RowChange` delta sequence or source revision gap |
| `KUI024` | `Error` | `SpecChunk` v1 wire protocol violation (`40 + 32*N + 16*A + S != frame.len()`, depth `> 16`, non-tree DAG, or `CapabilityPolicy` rejection) |
| `KUI025` | `Error` | Platform host or rendering backend capability negotiation / device-recovery failure |

## 4. Structured `causes` JSON Schema & `v0.1` Compilable Snippet

Diagnostics capture exact Rust call sites via `#[track_caller]` and emit a zero-`serde` RFC 8259 **`causes` array**:

```json
{
  "schema_version": 1,
  "code": "KUI004",
  "severity": "warning",
  "frame": 12,
  "revision": 4,
  "node_path": "statusbar/git_branch/label",
  "source": { "file": "src/statusbar.rs", "line": 67, "column": 13 },
  "message": "label ink clipped by 48px",
  "causes": [
    {
      "kind": "fixed_axis_constraint",
      "ancestor_path": "statusbar/git_branch",
      "axis": "width",
      "limit_px": 96,
      "line": 58
    }
  ]
}
```

### `v0.1` Diagnostic & Compact JSON Verification Snippet (Compiles Today)

```rust
use kpui::diagnostics::{DiagCode, Diagnostic, DiagnosticCause, Severity, SourceSite};
use kpui::prelude::*;

#[track_caller]
pub fn build_clip_diagnostic(limit_px: f32) -> Diagnostic {
    Diagnostic::capture(
        DiagCode::UnintentionalTextClip,
        "statusbar/git_branch/label",
        "label ink clipped by 48px",
    )
    .with_frame(12)
    .with_revision(Revision(4))
    .with_cause(DiagnosticCause::FixedAxisConstraint {
        ancestor_path: String::from("statusbar/git_branch"),
        axis: "width",
        limit_px,
        site: SourceSite::capture(),
    })
}

fn main() {
    assert_eq!(DiagCode::DuplicateSiblingKey.default_severity(), Severity::Error);
    assert_eq!(DiagCode::UnintentionalTextClip.default_severity(), Severity::Warning);
    assert_eq!(DiagCode::ExcessiveScopeRebuild.default_severity(), Severity::PerfWarning);

    let diag = build_clip_diagnostic(96.0);
    let json = diag.to_compact_json();
    let viewport = Size::new(Px(1280.0), Px(800.0));

    assert_eq!(diag.code().as_str(), "KUI004");
    assert_eq!(diag.severity(), Severity::Warning);
    assert!(json.contains("\"code\":\"KUI004\""));
    assert!(json.contains("\"kind\":\"fixed_axis_constraint\""));
    assert!(viewport.width.0 > 0.0 && viewport.height.0 > 0.0);
}
```
