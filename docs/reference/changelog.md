<!-- @author kongweiguang -->
# 版本与路线图

本文档记录 `kpui` 与 `kpui-docs` 的当前版本能力与后续规划，所有兼容基线均锚定精确的 40 位十六进制 Git Commit SHA。

## 当前版本：`v0.1.0`（预发布基线）

- **兼容提交**：`3c67aa9208f86394ca66d4d6cd8ca2c0c78e4b45`
- **开源协议**：`Apache-2.0`
- **文档站架构**：**Fumadocs v16 Spacious**（`21 × 2 = 42` 页对称双语文档、暗色内嵌画布、Mermaid 矢量图、离线多语言搜索、`Copy Markdown` 与标准 **Agent Skill** 分层包 `skills/kpui/SKILL.md`）。

### 已就绪能力

- **核心运行时**：32B 纯整型 `Slot`、`SlotWriter`、`ScopePayloadBank`、紧凑 `NodeLocator`（10k 节点堆降至 `1.40 MiB` 级）、`StoreState` 事务回滚、代际路由 `Route` / `ActionBinding` 与单向防重入相位机。
- **声明式 UI 与样式阴影**：`SlotWriterExt`（`column` / `hstack` / `label` / `button`）、`JustifyContent` / `AlignItems` / 列回流、`PaintStyle::with_vertical_gradient`、6 档语义 `Elevation` 与 **256 KiB 9-slice 高斯阴影缓存**、`ThemeTokens` 与 VS Code JSONC 主题解析。
- **多窗口与原生系统集成**：`DesktopRuntime` 多窗口与八阶段 `WindowCloseState` 关闭协议、`FramePermit`、无边框自定义标题栏、实时 IMM32 中文输入法、UTF-16 剪贴板（`ClipboardError`）、12 种 `CursorIcon` 系统光标、逆序命中路由、滚轮接线与同步 UIA（`WM_GETOBJECT`）。
- **布局、文本与渲染**：五阶段约束布局、共享边分数 DPI 吸附、`DirectWrite` / `PinnedPortable` 双轨排版、Direct3D 11 AOT `.cso`（修复 `quad.hlsl` 边界语义 + 验证 WARP 与 `kernel_scalar` 像素等价）与安全标量参考 CPU 光栅器。
- **内置组件与可选家族**：全部 15 个 `kpui_kit` 控件（`Button`、`IconButton`、`Checkbox`、`RadioOption`、`ToggleSwitch`、`ShortcutBadge`、`Splitter`、`Scrollbar`、`TextInput`、`SearchInput`、`DropdownSelect`、`Menu`、`ModalShell`、`CommandPaletteShell`、`Toast`）、`kpui_base` 无样式原子、`kpui_dock`、`kpui_data` 与 `kpui_canvas`。
- **插件协议与测试工具**：对齐黄金向量的 `SpecChunk v1` 线格式与 `validate_spec_chunk`、`ExternalSurface` NV12 守卫、`kpui_test::TestHost`、`KUI001–KUI025`、`kpui_inspect`、`kpui_mcp` 与 `kpui_bench`。

## 后续路线图

1. **可选图标与图片资源包**：独立于极小核心之外，按需提供 SVG 图标库与常见图片解码扩展。
2. **SIMD `64×64` CPU 快路径与更多交互基准**。
3. **Kode 开源代码编辑器与终端工作台**（[kpui-rs/kode](https://github.com/kpui-rs/kode)，`GPL-3.0-or-later`）。
4. **插件运行时宿主**：在已对齐的 `SpecChunk v1` 协议之上提供隔离 IPC 子进程与 Wasm 沙箱。
5. **跨平台后端**：新增 macOS（AppKit + Metal + CoreText）与 Linux（Wayland + Vulkan）隔离后端包。
