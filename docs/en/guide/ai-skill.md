<!-- @author kongweiguang -->
# AI Agent Authoring Guide

KPUI is engineered from first principles for **AI Coding Agents** (Claude Code, Codex, Antigravity, Cursor) to achieve near-100% first-try Rust compilation and autonomous, screenshot-free UI verification. By eliminating `'a` view lifetimes, nested generic return types, and `RefCell` callback graphs, KPUI removes the exact failure modes where LLMs struggle in Rust GUI development.

::: tip Machine-Readable Knowledge Base (`/llms.txt`)
Point your AI assistant at `/kpui-docs/llms.txt` (`version: 0.1.0-contract-v4`, pinned to `compatible_kpui_rev: 71dfb3415e6b4089062bad8cbf6e2f806b4713c5`) to load KPUI's complete 16-route map, 28-package inventory, 8 Open Extension Families, `KUI001–KUI025` taxonomy, and hard denylist in under 2,500 tokens.
:::

## 1. Eight Golden Rules for First-Try Compilation

1. **Monomorphic, Lifetime-Free Emitters**:
   Author UI views as plain functions `pub fn emit_panel(cx: &ReadCtx, ui: &mut SlotWriter)` and virtualized row views as `pub fn emit_row(cx: &ReadCtx, row: RowKey, ui: &mut SlotWriter)`—never nested generic view trees.
2. **Checked `RowKey(NonZeroU64)` & Parent-Local `ReconcileKey`**:
   Construct row keys via `let Some(row) = RowKey::new(id) else { ... };` and `NodeKey::from_row(row)`, never transient viewport indices. Keep sibling `NodeKey`s unique under each `(ScopeId, parent NodeId)` (`KUI001` rejects duplicates transactionally).
3. **Scoped Dynamic Payloads (`ScopePayloadBank`)**:
   Emit dynamic formatted strings into the scope's `ScopePayloadBank` so backing memory retires automatically when the chunk updates and `ChunkDiff` compares backing payload bytes alongside 32-byte `Slot`s.
4. **16-Byte Generational `ActionBinding { route: RouteId, payload: u64 }`**:
   Register typed `Route<P>` handles up front and call `route.bind(payload)` inside loops—never allocate `Box<dyn Fn>` closures per row.
5. **Mutations Exclusively in `Phase::Reduce`**:
   Keep `Emit` and `Layout` pure and read-only; schedule async I/O, dialogs, and subprocesses via `tx.effect(...)` for `Phase::Effects`.
6. **Bounded Component Scopes (`<= 256` Slots)**:
   Mount independently changing panels (sidebar, active pane, status bar, popups) as child `ScopeId`s so localized updates never trip `KUI013`.
7. **Zero Panic Helpers & `<= 500` Lines per `.rs` File**:
   Library and example code must handle `Option` and `Result` explicitly without panic helpers, avoid multi-bool signatures (`max-fn-params-bools = 1`), and split modules before crossing 500 lines.
8. **Respect the Implemented Baseline & Planned Milestones**:
   The current `M1 + M2` baseline is implemented at compatible revision `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`; `WP-07b`, M3, and M5 remain planned. Run the workspace demos with `cargo run -p hello_counter` and `cargo run -p stress_10k_240hz`.

## 2. Autonomous Headless Verification Loop

```mermaid
flowchart LR
    Read["1. Load /llms.txt & Seam Contracts"] --> Edit["2. Author <= 500-Line Safe Monomorphic Rust"]
    Edit --> Check["3. Scoped cargo check / test -p <crate>"]
    Check --> Lint["4. WP-07a TestHost + Oracle 1"]
    Lint --> Planned["WP-07b: Full 3-Oracles (Planned)"]
    Lint -->|M1/M2 baseline work| Policy["5. kpui_bench --check-policy & clippy -D warnings"]
```

### Recommended System Prompt Snippet for Coding Agents

```markdown
When authoring or reviewing KPUI (Rust 2024, MSRV 1.95) code:
1. Read /kpui-docs/llms.txt (0.1.0-contract-v4, compatible_kpui_rev: 71dfb3415e6b4089062bad8cbf6e2f806b4713c5) and check the implemented M1+M2 baseline against planned WP-07b/M3/M5 work.
2. Keep UI emitters lifetime-free, non-generic, and closure-free; handle RowKey::new(id) Options explicitly with zero panic helpers.
3. Place shared styles in Tier-1 kpui_style::StyleTable; encapsulate cross-seam options with private fields + with_* builders + plain/is_*/has_* getters.
4. Extend solely via the 8 Open Extension Families (plugin byte transport uses PluginTransport; validation is strictly host-owned validate_spec_chunk).
5. Enforce #![deny(unsafe_code)] and <= 500 lines per .rs file; verify with scoped cargo test -p <crate> and kpui_bench --check-policy.
```
