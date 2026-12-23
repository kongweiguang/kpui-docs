<!-- @author kongweiguang -->
# AI Workflow

KPUI avoids the Rust UI patterns that trip up coding agents—no deep nested generics, no lifetime-infected view trees, no implicit dynamic borrows—and ships an **installable Agent Skill (`SKILL.md`)** plus a closed-loop verification workflow.

## Closed-Loop Workflow

```mermaid
flowchart LR
    Skill["1. Install kpui Skill (SKILL.md)"] --> Code["2. Write monomorphic UI code"]
    Code --> Check["3. Run cargo test & TestHost"]
    Check -->|KUI001–KUI025 reported| Code
    Check -->|Live window check| MCP["4. Attach kpui_mcp"]
    MCP -->|Layout / semantic issue| Code
```

### 1. Install the KPUI Agent Skill (Recommended)

Rather than stuffing an entire documentation site into context, the **KPUI Agent Skill** uses progressive disclosure: `skills/kpui/SKILL.md` provides core rules and a complete compilable recipe, backed by 8 focused topic files under `skills/kpui/references/` for Antigravity, Claude Code, Codex, and Cursor.

Copy the [`skills/kpui/`](https://github.com/kpui-rs/kpui-docs/tree/main/skills/kpui) directory into your project's skills directory:

```powershell
# Project-local install (recommended): download SKILL.md and references/
$dest = ".agents/skills/kpui/references"
New-Item -ItemType Directory -Force $dest | Out-Null
$base = "https://kpui-rs.github.io/kpui-docs"
Invoke-WebRequest "$base/SKILL.md" -OutFile ".agents/skills/kpui/SKILL.md"
@(
  "views-state-and-routes.md",
  "styling-and-themes.md",
  "controls-and-interaction.md",
  "layout-lists-and-text.md",
  "families-dock-data-canvas.md",
  "extensions-and-plugins.md",
  "testing-diagnostics-and-mcp.md",
  "architecture-and-guardrails.md"
) | ForEach-Object {
  Invoke-WebRequest "$base/references/$_" -OutFile "$dest/$_"
}
```

You can also browse the hosted entry file at [`/SKILL.md`](/SKILL.md). Once installed, the skill activates automatically whenever you author, review, or debug KPUI code.

### 2. Verify Headlessly with `TestHost`

Without launching a window or relying on screenshots, agents can drive clicks, advance logical time, and assert clean geometry and accessibility in millisecond unit tests:

- `host.dispatch(...)` sends input events;
- `host.advance_clock_ms(16)` advances timers and animations deterministically;
- `host.assert_lints()` flags overflow, clipping, overlap, missing labels, and undersized hit targets.

See [Testing & Diagnostics](/en/reference/testing-and-diagnostics/).

### 3. Inspect Live Windows via `kpui_mcp`

For a running app that enables `--inspect-serve`, attach the standalone `kpui_mcp` stdio sidecar using its loopback address and 64-hex-character session token:

```powershell
# Terminal 1: launch example with loopback inspect endpoint
cargo run -p hello_counter --features kpui/inspect -- --inspect-serve

# Terminal 2: attach kpui_mcp stdio sidecar
cargo run -p kpui_mcp -- --stdio --addr 127.0.0.1:PORT --token HEX64_TOKEN
```

Security note: `kpui_inspect` binds to loopback only, requires a 64-hex-character `SessionToken`, and automatically redacts inputs marked with `InputFlags::SENSITIVE`.
