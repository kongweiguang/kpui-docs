<!-- @author kongweiguang -->
# AI Agent Authoring Guide

KPUI is optimized for **AI Coding Agents** to achieve near-100% first-try compilation and autonomous self-verification.

::: tip Machine-Readable Reference
Feed `/kpui-docs/llms.txt` directly to your AI coding assistant for a compact summary of KPUI's ten architectural invariants.
:::

## Five Golden Rules for Agents

1. **Monomorphic, Lifetime-Free Emission**: Always author UI emitters as plain functions `fn(&ReadCtx, &mut SlotWriter)` with zero `'a` lifetimes and zero nested generic return types.
2. **Persistent `RowKey` Identity**: Derive virtual row keys from stable domain entity IDs (`NodeKey::from_row(row_key)`), never transient viewport indices.
3. **Reducer-Only Mutations**: Mutate stores exclusively in `Phase::Reduce`; keep `Emit` and `Layout` pure and read-only.
4. **Bounded Scopes (`<= 256` Slots)**: Mount independently updated panels as child `ScopeId`s so localized state changes stay `O(1)`.
5. **Headless Causal Verification**: Pair every UI change with a `TestHost` test running `assert_lints()` (`KUI001–KUI014`) and `assert_incremental_matches_full()` (`KUI015`).
