<!-- @author kongweiguang -->
# AI 编程工作流

KPUI 在 API 设计上刻意避开了让 AI 最容易写错的陷阱——没有深层泛型类型体操，没有生命周期传染，没有隐式动态借用，并提供 **可直接安装的 Agent Skill**（`SKILL.md`）与实时检查闭环。

## 三步搭建 AI 闭环

```mermaid
flowchart LR
    Skill["1. 安装 kpui Skill (SKILL.md)"] --> Code["2. 编写单态化 UI 代码"]
    Code --> Check["3. 运行 cargo test & TestHost"]
    Check -->|存在 KUI001–KUI025| Code
    Check -->|实时窗口验证| MCP["4. 启动 kpui_mcp 检查"]
    MCP -->|发现布局/语义问题| Code
```

### 第一步：安装 KPUI Agent Skill（推荐）

相比把整站文档塞进上下文，**KPUI Agent Skill** 采用渐进式按需加载结构：`skills/kpui/SKILL.md` 负责入口规则与最小完整示例，8 份专题文档位于 `skills/kpui/references/` 下，在 Antigravity、Claude Code、Codex、Cursor 等支持 `SKILL.md` 规范的 Agent 中开箱即用。

将本仓库的 [`skills/kpui/`](https://github.com/kpui-rs/kpui-docs/tree/main/skills/kpui) 整个目录复制到你的项目或全局 Skill 目录即可：

```powershell
# 项目级安装（推荐）：完整复制 SKILL.md 与 references/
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

也可以直接查看或下载站点托管的 [`/SKILL.md`](/SKILL.md)。安装后，Agent 在你编写、评审或调试 KPUI 界面时会自动激活这份 Skill，按需读取对应专题并遵循：

- 单态化无 `'a` 生命周期的 `SlotWriter` 声明写法；
- 稳定 `NodeKey` / 非零 `RowKey::new(id)` 与强类型 `Route::bind`；
- 零 `.unwrap()` / `.expect()` 与 `KUI001–KUI025` 根因修复规则；
- 八大开放扩展族真实签名、安全插件契约与架构护栏。

### 第二步：用无头 `TestHost` 自动校验界面

无需弹窗截图，AI 可以在毫秒级单测里驱动点击、推进时钟、断言布局无裁切、无重叠、无死循环、无非法状态：

- `host.dispatch(...)` 派发交互事件；
- `host.advance_clock_ms(16)` 手动推进动画和定时器；
- `host.assert_lints()` 扫描几何溢出、文本截断、可访问性缺失、命中热区过小等结构化问题；
- 详见 [无头测试与诊断码](/reference/testing-and-diagnostics/)。

### 第三步：连接实时 `kpui_mcp` 检查工具

对正在运行的窗口（例如开启了 `--inspect-serve` 的 `hello_counter`），你可以挂载独立的 `kpui_mcp` stdio 服务（零运行时侵入，需要显式传入回环地址与 64 位十六进制会话令牌）：

```powershell
# 终端 1：启动带 inspect 端点的示例
cargo run -p hello_counter --features kpui/inspect -- --inspect-serve

# 终端 2：使用输出的地址和令牌启动 kpui_mcp stdio 侧车
cargo run -p kpui_mcp -- --stdio --addr 127.0.0.1:PORT --token HEX64_TOKEN
```

安全提示：`kpui_inspect` 仅绑定本机回环地址，必须携带 64 位十六进制 `SessionToken`，且标记为敏感的输入字段（`InputFlags::SENSITIVE`）在检查输出中会自动脱敏。
