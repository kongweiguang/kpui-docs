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

相比把整站文档塞进上下文，**Agent Skill** 会按需加载核心 API 约束、常见错误红线与校验流程，在 Antigravity、Claude Code、Codex、Cursor 等支持 `SKILL.md` 规范的 Agent 中开箱即用。

将本仓库的 [`skills/kpui/SKILL.md`](https://github.com/kongweiguang/kpui-docs/blob/main/skills/kpui/SKILL.md) 复制到你的项目或全局 Skill 目录即可：

```powershell
# 项目级安装（推荐）
New-Item -ItemType Directory -Force ".agents/skills/kpui" | Out-Null
Invoke-WebRequest "https://kongweiguang.github.io/kpui-docs/SKILL.md" -OutFile ".agents/skills/kpui/SKILL.md"
```

也可以直接查看或下载站点托管的 [`/SKILL.md`](/SKILL.md)。安装后，Agent 在你编写或调试 KPUI 界面时会自动激活这份 Skill，遵循：

- 单态化无 `'a` 生命周期的 `SlotWriter` 声明写法；
- 稳定 `NodeKey` / 非零 `RowKey::new(id)` 与强类型 `Route::bind`；
- 零 `.unwrap()` / `.expect()` 与 `KUI001–KUI025` 根因修复规则。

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

::: info 关于 `/llms.txt`
在本地 IDE / Coding Agent 中请优先使用上面的 **Agent Skill（`SKILL.md`）**。本站同时保留了一份静态 [`/llms.txt`](/llms.txt) 目录索引，仅用于不支持本地 Skill 安装的网页检索或外部爬虫抓取。
:::
