<!-- @author kongweiguang -->
# KPUI Docs

Official bilingual (`zh-CN` / `en-US`) documentation, architectural reference, and `/llms.txt` AI Agent knowledge base for [KPUI](https://github.com/kongweiguang/kpui) — an ultra-high-performance, ultra-compact (`<= 2.5 MB` Windows GPU binary), Agent-First native UI framework in Rust.

## Information Architecture (`16 zh-CN + 16 en = 32` Content Pages)

- **Guide (`guide/`)**: `what-is-kpui`, `quickstart`, `mental-model`, `ai-skill`
- **Core Engine (`core/`)**: `slot-and-state`, `layout-and-virtualization`, `text-and-ime`, `scene-and-rendering`
- **Extensibility (`extensions/`)**: `overview`, `headless-base-and-kit`, `custom-canvas-and-shaders`, `plugin-sandbox`
- **Testing & Reference (`reference/`)**: `testing-and-linter`, `binary-size-and-perf`, `crates-and-features`, `changelog`
- **LLM / Agent Reference**: `docs/public/llms.txt` (served at `/kpui-docs/llms.txt`)

## Local Development & Verification

Requires **Node.js `>= 22`** and **`pnpm`** (pinned via `packageManager` in `package.json`):

```bash
pnpm install --frozen-lockfile
pnpm docs:dev
pnpm docs:build
```

When developing alongside a sibling checkout of [`kongweiguang/kpui`](https://github.com/kongweiguang/kpui) (pinned at `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`), build `kpui` and run the Markdown contract & doctest verifier:

```bash
cargo build -p kpui --all-features --locked
cargo run -p kpui_bench -- --verify-markdown ../kpui-docs/docs
```

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). See [CONTRIBUTING.md](./CONTRIBUTING.md) for contribution guidelines.
