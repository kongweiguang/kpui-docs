<!-- @author kongweiguang -->
# 八大开放扩展契约与 SOLID 规范

KPUI 严格遵循系统级 Rust 的 **SOLID 与开闭原则（Open-Closed Principle）**：内核（`kpui_kernel`, `kpui_layout`, `kpui_scene`）对修改封闭，绝不为任何具体业务组件写硬编码分支；一切高阶能力均通过八大公开契约无侵入接入。

## 八大公开扩展点（Open Extension Seams）

| 扩展契约 | 所属 Crate | 典型扩展场景 |
| --- | --- | --- |
| `ComponentDriver` | `kpui_kernel` | 挂载拥有独立文档缓冲、语法树或终端网格的重型有状态组件（如 [Kode](https://github.com/kongweiguang/kode) 代码编辑器与 ConPTY 终端） |
| `LayoutAlgorithm` | `kpui_layout` | 注册二维 CSS Grid、瀑布流或流程图自动排布算法，自动接入 `LayoutDeps` 依赖防火墙 |
| `TextBackend` | `kpui_text` | 切换操作系统原生字体引擎（`DirectWrite` / `CoreText`）与跨平台确定性排版器 |
| `CanvasPainter` | `kpui_render` | 在内容坐标系驻留复杂矢量路径（K 线图、Git 提交分支图），平移缩放仅改视口矩阵 |
| `RenderPass` | `kpui_render` | 接入绑定构建期预编译字节码的自定义高性能 GPU 着色器管线 |
| `ExternalSurface` | `kpui_render` | 零拷贝合成硬件解码视频帧、跨进程共享纹理或原生子图层 |
| `PlatformPopupHost` | `kpui_platform` | 将同一棵逻辑 UI 树中的菜单、补全框与 Tooltip 投射至跨出主窗口边界的原生浮动表面 |
| `SpecChunk` Validator | `kpui_ext` | 经九道防腐安全闸门校验后，动态挂载 Wasm 或独立子进程发来的外部插件面板 |

## 开源 API 演进与设计模式规范

1. **封闭内部辅助 Trait（`sealed::Sealed`）**：非公开扩展点的内部辅助 Trait 一律封闭，确保小版本迭代不产生 SemVer 破坏。
2. **跨边界 Seam Builder 模式**：所有跨模块配置与快照结构体（如 `WindowConfig`, `TestConfig`, `PassRequirements`）统一采用**私有字段 + `with_*` 按值链式设置器 + 同名/`is_*`/`has_*` 读取器**。
3. **非穷尽增长保护（`#[non_exhaustive]`）**：主题令牌 `ThemeTokens`、性能预算 `Budget`、事件 `PlatformEvent` 与诊断码 `DiagCode` 均标注 `#[non_exhaustive]`，保障下游生态平滑升级。
