<!-- @author kongweiguang -->
# KPUI Docs

Official bilingual (`zh-CN` / `en-US`) documentation, architectural reference, and progressive-disclosure Agent Skill (`skills/kpui/`) for [KPUI](https://github.com/kpui-rs/kpui) — an ultra-high-performance, ultra-compact (`<= 2.5 MB` Windows GPU binary), Agent-First native UI framework in Rust.

## Information Architecture (`16 zh-CN + 16 en = 32` Content Pages)

- **Start (`start/`)**: `overview`, `quickstart`, `concepts`, `ai-workflow`
- **Building UI (`ui/`)**: `views-and-state`, `styling-and-themes`, `layout-and-lists`, `text-input-and-ime`
- **Components & Extensions (`components/`)**: `kit-controls`, `headless-and-interaction`, `dock-data-canvas`, `extensibility-and-plugins`
- **Testing & Reference (`reference/`)**: `testing-and-diagnostics`, `rendering-and-performance`, `architecture-and-crates`, `changelog`
- **Agent Skill**: `skills/kpui/SKILL.md` + `skills/kpui/references/` (served at `/kpui-docs/SKILL.md` and `/kpui-docs/references/*.md`)

## Local Development & Verification

Requires **Node.js `>= 22`** and **`pnpm`** (pinned via `packageManager` in `package.json`):

```bash
pnpm install --frozen-lockfile
pnpm docs:dev
pnpm docs:build
```

When developing alongside a sibling checkout of [`kpui-rs/kpui`](https://github.com/kpui-rs/kpui) (pinned at `d1824dfc6d93624438987c063f5ccc64c026aac2`), build `kpui` and run the Markdown contract & doctest verifier:

```bash
cargo build -p kpui --all-features --locked
cargo run -p kpui_bench -- --verify-markdown ../kpui-docs/docs
```

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). See [CONTRIBUTING.md](./CONTRIBUTING.md) for contribution guidelines.
