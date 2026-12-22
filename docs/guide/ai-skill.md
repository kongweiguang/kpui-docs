<!-- @author kongweiguang -->
# AI Agent 编程指南

KPUI 从第一行架构规格起就专为 **AI Coding Agents**（Claude Code、Codex、Antigravity、Cursor）的高一次编译通过率与零截图闭环自检而设计。大模型在写传统 Rust GUI 时最容易栽在 `'a` 生命周期借用报错、嵌套泛型分支不匹配与 `RefCell` 运行时崩溃上——KPUI 从类型系统源头物理移除了这些陷阱。

::: tip 机器可读速查入口 (`/llms.txt`)
请直接将本站点静态导出的 `/kpui-docs/llms.txt`（`version: 0.1.0-contract-v3`，锚定 `compatible_kpui_rev: e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307`）喂给你的 AI 编程助手，使其在不到 2,500 Tokens 的上下文内完整掌握 KPUI 的 16 条路由、27 包矩阵、八大扩展家族、`KUI001–KUI025` 诊断码与禁用清单。
:::

## 1. 让 Agent 一次编译通过的八条黄金铁律

1. **发射函数零生命周期、零泛型返回**：
   所有 UI 渲染函数统一写作 `pub fn emit_panel(cx: &ReadCtx, ui: &mut SlotWriter)`，虚拟行渲染器统一写作 `pub fn emit_row(cx: &ReadCtx, row: RowKey, ui: &mut SlotWriter)`。绝不返回嵌套泛型组件树。
2. **持久非零 `RowKey` 与父局部对账 `ReconcileKey`**：
   永远从业务实体的非零持久 ID 受检构造 `let Some(row) = RowKey::new(id) else { ... };` 并调用 `NodeKey::from_row(row)`，绝不用屏幕临时下标充当行键；同一父容器下兄弟 `NodeKey` 必须唯一（重复将被原子拒收并报 `KUI001`）。
3. **动态字符串走 `ScopePayloadBank`，杜绝全局追加池**：
   高频变化文本通过 `SlotWriter` 写入当前作用域绑定的 `ScopePayloadBank`，并由连带内容 `ChunkDiff` 自动识别载荷变更。
4. **事件绑定用 16 字节 `ActionBinding { route: RouteId, payload: u64 }`**：
   预先在注册阶段申请强类型代际路由 `Route<P>`，渲染循环内只调用 `route.bind(payload)` 生成 16 字节 `Copy` 值对象，零行级 `Box<dyn Fn>` 堆分配。
5. **状态变更严格收口于 `Phase::Reduce`**：
   `Emit` 与 `Layout` 阶段仅持只读快照视图；文件读写、进程调用与剪贴板操作一律通过 `tx.effect(...)` 推迟至 `Phase::Effects` 执行。
6. **单 `Scope` 保持在 `<= 256` 个 `Slot` 以内**：
   将独立刷新的侧边栏、内容面板、状态栏与浮层挂载为独立子 `ScopeId`，避免局部状态变动重刷整窗触发 `KUI013`。
7. **零 Panic 解包与 500 行单文件红线**：
   全仓库代码与示例代码禁止调用 `Option`/`Result` 的强行崩溃解包方法、禁止 `todo!` 与调试打印宏，禁止超过 1 个布尔入参，单个 `.rs` 文件严格 `<= 500 行`。
8. **先查实现基线标签再写调用**：
   写代码前区分当前 **`v0.1` 已编译契约基线** 与 **`M1–M5` 运行时实施目标**，示例包统一使用 `cargo run -p hello_counter` 运行。

## 2. Agent 自动化无头闭环工作流

```mermaid
flowchart LR
    Read["1. 读取 /llms.txt 与模块契约"] --> Edit["2. 编写 <= 500 行单态化 Safe Rust"]
    Edit --> Check["3. cargo check / test -p <crate> 局部快检"]
    Check --> Lint["4. TestHost 跑 KUI001-025 + KUI015 三大等价预言机"]
    Lint -->|发现 causes 因果报错| Fix["沿 source file:line 精确修复父级约束"]
    Fix --> Check
    Lint -->|0 警告 0 偏差| Policy["5. kpui_bench --check-policy & clippy -D warnings"]
```

### 推荐挂载给 AI Agent 的系统提示词片段

```markdown
你在编写 KPUI (Rust 2024, MSRV 1.95) 代码时必须遵守：
1. 先查阅 /kpui-docs/llms.txt (0.1.0-contract-v3, compatible_kpui_rev: e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307)，确认当前包所处的 Wave-0 基线或里程碑契约。
2. UI 发射函数保持 0 生命周期参数、0 泛型返回、0 行级堆闭包；使用 RowKey::new(id) 受检处理 Option，严禁使用崩溃解包方法。
3. 共享样式走 Tier-1 kpui_style::StyleTable；跨边界配置结构体一律私有字段 + with_* 构建器 + 同名/is_*/has_* 读取器。
4. 扩展能力必须走八大开放扩展家族（外部插件传输契约为 PluginTransport，校验由宿主独占函数 validate_spec_chunk 执行）。
5. 单文件 <= 500 行，默认 #![deny(unsafe_code)]，修改后执行局部 cargo test -p <crate> 与 kpui_bench --check-policy 验证。
```
