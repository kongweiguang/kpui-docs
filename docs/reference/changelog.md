<!-- @author kongweiguang -->
# 版本与路线图

本文档记录 `kpui` 与 `kpui-docs` 的当前版本能力与后续规划，所有兼容基线均锚定精确的 40 位十六进制 Git Commit SHA。

## 当前版本：`v0.1.0`（预发布基线）

- **兼容提交**：`a9df4193b51f99db0ff44c4c75382b0125d36203`
- **开源协议**：`Apache-2.0`
- **文档站架构**：已从 VitePress 全面升级为 **Fumadocs v16 Spacious**（暗色内嵌画布布局、Mermaid 矢量架构图、中英双语 32 页静态导出、离线多语言搜索与 `Copy Markdown`）。

### 已就绪能力

- **核心运行时**：32B 纯整型 `Slot`、`SlotWriter`、`ScopePayloadBank`、`StoreState` 事务回滚、代际路由 `Route` / `ActionBinding`、单向防重入相位机与 `DirtyFlags`。
- **样式与主题**：Tier-1 `StyleTable` 享元去重、`Palette` 动态换肤、`ThemeTokens::dark()` / `light()` 与 VS Code JSONC 主题导入（`parse_vscode_theme`）。
- **布局与文本**：五阶段约束布局、累积 `f64` 共享边分数 DPI 吸附、`DirectWrite` / `PinnedPortable` 双轨排版、`Arc<ParagraphLayout>` 单一事实源与 `TextSession` 中文输入法会话保护。
- **渲染与宿主**：Windows Win32 + DirectComposition 原生宿主、UIA 无障碍桥、Direct3D 11 AOT `.cso` GPU 后端（含 WARP `TilePolicy` 策略）、内置安全标量参考 CPU 光栅器。
- **内置组件与可选家族**：`kpui_base` 无样式交互底座、`kpui_kit` 桌面标准控件、`kpui_dock` 分屏停靠树、`kpui_data` 虚拟树与数据表、`kpui_canvas` 保留式 2D 矢量画布。
- **测试、基准与 AI 工具链**：`kpui_test::TestHost`、完整 `KUI001–KUI025` 诊断体系、`kpui_inspect` 回环鉴权端点、`kpui_mcp` stdio 检查侧车与 `kpui_bench` 门禁工具。

## 后续路线图

1. **性能优化与完整验收**：SIMD `64×64` CPU 快路径、更多交互场景基准与三预言机全量差分覆盖。
2. **Kode 开源代码编辑器与终端工作台**（独立仓库 `kongweiguang/kode`，`GPL-3.0-or-later`）：基于 KPUI 公开扩展族验证真实 IDE 级大文件编辑、ConPTY 终端、并排 Git Diff 与零 WebView 预览。
3. **插件运行时**：在已冻结的 `SpecChunk v1` 协议之上提供受限子进程与 Wasm 插件宿主实现。
4. **跨平台后端**：新增 macOS（AppKit + Metal + CoreText）与 Linux（Wayland + Vulkan）隔离后端包。
