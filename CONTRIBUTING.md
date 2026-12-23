<!-- @author kongweiguang -->
# Contributing to KPUI Docs

Thank you for contributing to `kpui-docs`, the official bilingual (`zh-CN` / `en-US`) documentation and AI Agent reference site for [KPUI](https://github.com/kpui-rs/kpui).

## 1. Documentation Standards & Route Parity

1. **100% Bilingual Symmetry (`16 zh-CN + 16 en = 32` Content Pages)**:
   - Every route under `docs/` (`zh-CN`, root locale `/`) MUST have an identical counterpart under `docs/en/` (`en-US`, `/en/`) with equivalent technical depth, Mermaid diagrams, and canonical Rust snippets.
   - Keep `scripts/sync-mdx.mjs` and the Agent Skill bundle (`skills/kpui/SKILL.md` + `skills/kpui/references/`) updated in lockstep whenever routes or public contracts evolve.
2. **Zero Dead Links**:
   - Broken internal links and missing Agent Skill references are rejected during `pnpm docs:build` and `kpui_bench --verify-markdown`.
3. **Explicit Implementation Status Labels**:
   - Clearly distinguish capabilities that compile in the current **`v0.1 Contract Baseline`** from **`M1–M5` / `M6` Engine Implementation Targets** so downstream developers and AI Coding Agents never confuse contract blueprints with completed runtime APIs.
4. **Canonical Rust Code Blocks**:
   - Target Rust `1.95+` (Edition `2024`).
   - UI emitters must remain lifetime-free (`fn(&ReadCtx, &mut SlotWriter)`), monomorphic, and free of per-row heap closures.
   - **Zero Panic Helpers**: Never write fallible unwrap/expect calls in documentation snippets; handle `Option` and `Result` explicitly (for example, `let Some(row) = RowKey::new(1) else { return; };`).
   - Use workspace package invocations (`cargo run -p hello_counter`) and pre-publication Git or sibling path dependencies while `publish = false` is active on `kpui`.

## 2. Local Verification Checklist

Before opening a pull request, run both the static site build and the cross-repository Markdown contract verifier:

```bash
# 1. Install exact lockfile dependencies (Node >= 22, pnpm matching packageManager)
pnpm install --frozen-lockfile

# 2. Build VitePress production bundle (enforces ignoreDeadLinks: false)
pnpm docs:build

# 3. From a sibling checkout of kpui-rs/kpui, verify Markdown contracts
cargo run -p kpui_bench -- --verify-markdown ../kpui-docs/docs
```

## 3. Licensing

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in `kpui-docs` by you shall be licensed under the [Apache License, Version 2.0](./LICENSE), without any additional terms or conditions.
