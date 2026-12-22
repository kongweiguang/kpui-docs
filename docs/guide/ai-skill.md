<!-- @author kongweiguang -->
# AI Agent 编程指南

KPUI 从第一行代码起就专为 **AI Coding Agents**（Claude Code、Codex、Antigravity、Cursor）的高一次编译通过率与自动化闭环自检而设计。

::: tip 机器可读速查入口
你可以直接将本站点静态导出的 `/kpui-docs/llms.txt` 挂载给你的 AI 助手，使其在极小上下文预算内掌握 KPUI 的全部硬性契约。
:::

## 让 Agent 一次写对的五条黄金法则

1. **永远保持发射函数零生命周期、零泛型返回**：
   UI 渲染函数只写普通函数 `fn emit_panel(cx: &ReadCtx, ui: &mut SlotWriter)`，列表行发射器统一写 `fn emit_row(cx: &ReadCtx, row: RowKey, ui: &mut SlotWriter)`。绝不构造嵌套泛型返回树。
2. **永远使用持久业务主键 `RowKey` 而非屏幕下标**：
   可排序、可搜索过滤的列表行必须从业务实体 ID 构造 `NodeKey::from_row(row_key)`，杜绝排序后焦点与选中态串台。
3. **一切状态变更集中在 `Phase::Reduce` 事务中**：
   `Emit` 与 `Layout` 阶段只读一致快照；异步 I/O 统一通过 `tx.effect(...)` 推迟至帧末执行，彻底消除重入 Panic。
4. **控制单个 `Scope` 粒度在 256 个 `Slot` 以内**：
   独立变化的侧边栏、编辑器面板、状态栏应挂载为独立子 `ScopeId`，否则局部刷新过大会触发 `KUI013` 性能诊断。
5. **用无头 `TestHost` 替代人工肉眼点测**：
   每次写完界面立刻补一个无头测试，同时执行 `assert_lints()`（拦截 `KUI001–KUI014` 裁切/重叠/零热区）与 `assert_incremental_matches_full()`（拦截 `KUI015` 增量缓存漏刷）。
