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

Rather than stuffing an entire documentation site into context, an **Agent Skill** loads on demand with the exact KPUI rules, API shapes, and verification commands across Antigravity, Claude Code, Codex, and Cursor.

Copy [`skills/kpui/SKILL.md`](https://github.com/kongweiguang/kpui-docs/blob/main/skills/kpui/SKILL.md) into your project's skills directory:

```powershell
# Project-local install (recommended)
New-Item -ItemType Directory -Force ".agents/skills/kpui" | Out-Null
Invoke-WebRequest "https://kongweiguang.github.io/kpui-docs/SKILL.md" -OutFile ".agents/skills/kpui/SKILL.md"
```

You can also grab the hosted copy at [`/SKILL.md`](/SKILL.md). Once installed, the skill activates automatically whenever you build or debug KPUI code.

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

::: info About `/llms.txt`
Use the **Agent Skill (`SKILL.md`)** above inside coding agents and IDEs. A static [`/llms.txt`](/llms.txt) index is also hosted solely for web-fetching tools and browsers that cannot install local skills.
:::
