<!-- @author kongweiguang -->
# 八大开放扩展家族与 SOLID 编码宪章

KPUI 严格践行系统级 Rust 的 **SOLID 与开闭原则（Open-Closed Principle, OCP）**：引擎内核（`kpui_kernel`, `kpui_style`, `kpui_layout`, `kpui_scene`）对修改彻底封闭，绝不为任何具体业务控件（如代码编辑器、伪终端、流程图）编写硬编码分支；一切高阶能力均通过**八大公开扩展家族（Eight Open Extension Families）**实现零内核改动挂载。独立仓库 [Kode](https://github.com/kongweiguang/kode) 完全作为外部消费者构建在公开门面之上，正是对 KPUI 开闭边界的终极物理检验。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：八大开放扩展家族完整冻结签名（`LayoutAlgorithm`, `ComponentDriver`, `CanvasPainter`, `RenderPass`, `ExternalSurface`, `TextBackend`, `PlatformHost` + `PlatformPopupHost`, `PluginTransport` + 宿主 `validate_spec_chunk`）与外部消费者集成编译夹具。
- **`M1–M3 / M6` 引擎实施目标**：各扩展家族底层调度器执行路径及跨后端共享行为一致性契约测试套件（Conformance Suites）。
:::

## 1. 八大权威开放扩展家族（Canonical 8 Extension Families）

每个扩展家族由主契约 Trait 及配套辅助模型接口组成，所有上下文入参（如 `MeasureCtx`, `ArrangeCtx`, `PrepareCtx`, `MountCtx`）均采用私有字段封装，确保未来扩充能力绝不破坏下游实现：

| # | 开放扩展家族 | 所属 Crate | 冻结签名、约束与配套契约 | 典型扩展场景 |
| --- | --- | --- | --- | --- |
| **1** | **`LayoutAlgorithm`** | `kpui_layout` | `LayoutAlgorithm: Debug + Send + Sync + 'static`：`measure(&self, &mut MeasureCtx, Constraints) -> Result<MeasuredSize, LayoutError>` + `arrange(&self, &mut ArrangeCtx, Size<Px>) -> Result<(), LayoutError>`（通过 `ArrangeCtx::place_child(&mut self, child, rect: Rect<Px>)` 放置子节点），配套 `RowSource` / 摘除后坐标 `RowChange` | 二维 CSS Grid、瀑布流、流程图自动布局及自定义百万行虚拟数据源 |
| **2** | **`ComponentDriver`** | `kpui_kernel` | `type Props: PartialEq + 'static; type State: StoreState; type Msg: 'static;` + 完整七钩子生命周期 `mount / on_props_changed / update / emit / paint_scene / ime_cursor_area / unmount`（`StoreState` 保障事务回滚与 `KUI015` 预言机重建） | 拥有独立文档缓冲、增量词法状态或 PTY 网格的重型有状态组件（如 [Kode](https://github.com/kongweiguang/kode) 编辑器与终端） |
| **3** | **`CanvasPainter`** | `kpui_render` | `CanvasPainter: Debug + Send + Sync + 'static`：`paint(&self, &mut CanvasCtx) -> Result<(), CanvasError>` + `paint_bounds(&self) -> Rect<Px>`（配合 `kpui_canvas` `RetainedPathId`） | 内容坐标系驻留 2D 矢量路径（Git 分支拓扑图、波形图、K 线图），平移缩放仅改矩阵 |
| **4** | **`RenderPass`** | `kpui_render` | `RenderPass: Debug + Send + Sync + 'static`：`requirements() -> PassRequirements` + `prepare` + `encode` + `on_device_lost`（配合 `kpui_shader_build` 离线 `.cso` 与禁止 `Clone` 的线性 `ResourceLease`） | 接入构建期 AOT 预编译的高性能自定义 GPU 着色器管线与设备丢失自愈 |
| **5** | **`ExternalSurface`** | `kpui_render` | `ExternalSurface: Debug + Send + Sync + 'static`：`acquire(&mut self, &mut ImportCtx) -> Result<SurfaceLease, SurfaceError>` + `content_version() -> Revision` + `is_opaque() -> bool` | 零拷贝合成硬件解码视频帧、DXGI 跨进程共享纹理或原生嵌入视图 |
| **6** | **`TextBackend`** | `kpui_text` | `TextBackend: Debug + Send + Sync + 'static`：`profile()` + `supports_background_shaping()` + `layout_paragraph(&ParagraphRequest) -> Result<Arc<ParagraphLayout>, TextError>`（通过公开受检构造器 `ParagraphLayout::build_checked` 组装）+ `Q6`（`1/64 px`）`rasterize` | 切换操作系统原生 `DirectWrite`（0 KB 字典）、确定性 `PinnedPortable` 引擎或外部自定义排版器 |
| **7** | **`PlatformHost` & `PlatformPopupHost`** | `kpui_platform` | 窗口生命周期、事件泵、零唤醒调度、`PlatformPopupHost`（`placement_mode`, `available_screen_room`, `show_popup`, `update_popup`, `hide_popup`），配对消费 `kpui_scene::FramePlan` 的 `kpui_render::RenderBackend` | 接入 Win32 + DirectComposition、无头 `TestHost`，以及未来 macOS Metal / Linux Wayland |
| **8** | **`PluginTransport`** | `kpui_ext` | `send` / `try_receive` / `shutdown` 字节帧传输通道，强制配对**宿主独占不可绕过函数 `validate_spec_chunk`**（严格核验 `40B SpecChunkHeader + 32B SpecNodeRecordV1 + 16B SpecActionRecordV1 + UTF-8 字符串池` 精确帧长） | 接入 IPC 独立子进程或 Wasm 沙箱动态面板（校验器 100% 归宿主所有，绝不由插件提供） |

```mermaid
flowchart TD
    App["下游生态与独立工作台 (如 Kode)"]
    App --> F1["1. LayoutAlgorithm + RowSource (kpui_layout)"]
    App --> F2["2. ComponentDriver<Props, State: StoreState, Msg> (kpui_kernel)"]
    App --> F3["3. CanvasPainter -> Result<(), CanvasError> (kpui_render)"]
    App --> F4["4. RenderPass + AOT .cso (kpui_render)"]
    App --> F5["5. ExternalSurface -> Result<SurfaceLease, SurfaceError> (kpui_render)"]
    App --> F6["6. TextBackend -> ParagraphLayout::build_checked (kpui_text)"]
    App --> F7["7. PlatformHost + PlatformPopupHost + RenderBackend (kpui_platform/render)"]
    App --> F8["8. PluginTransport -> Host validate_spec_chunk (kpui_ext)"]
```

## 2. 系统级 Rust 的 SOLID 落地准则（零 Java 式过度包装）

- **S · 单一职责**：数据常驻扁平表（`SlotPagePool`, `StyleTable`, `LayoutStore`, `SceneStore` 产出 `FramePlan`），算法拆为单向纯职责阶段，每个 `.rs` 文件严格 `<= 500 行` 且零 `mod.rs`。
- **O · 开闭原则**：新增重型组件或渲染特效永远走上述八大扩展家族，核心 Crate 零业务特判，并由独立集成测试包中的外部消费者编译夹具逐项完整实例化校验。
- **L · 里氏替换**：每套开放 Trait 附带共享行为一致性契约测试（例如任何 `TextBackend` 的 `ink_bounds` 必须包容全部非零 Alpha 像素；任何 `LayoutAlgorithm::measure` 必须纯函数幂等且满足输入 `Constraints`）。
- **I · 接口隔离**：按执行相位切割能力令牌——`emit` 只拿 `(&ReadCtx, &mut SlotWriter)`，`reduce` 只拿 `&mut Tx`，`measure` 只拿 `&mut MeasureCtx`，`arrange` 只拿 `&mut ArrangeCtx`，编译期封死越权调用。
- **D · 依赖倒置**：`kpui_render` 单向消费 `kpui_scene::FramePlan`；高层绝不反向感知 `HWND`、`ID3D11Device` 或 `DirectWrite`。

## 3. 开源 SemVer 演进保护与七类公开类型规范

为彻底消灭“加一个配置字段导致全网下游代码编译报错”的开源破坏性变更，KPUI 将所有公开类型严格划归七类：

1. **定长二进制 ABI 值类型**（如 `Slot(32B)`, `LayoutBox(32B)`, `LayoutMemo(16B)`, `ActionBinding(16B)`, `BlockSummary(16B)`）：`#[repr(C)]` + 编译期 `size_of` 与 `align_of` 断言；跨进程协议（`SpecChunkHeader(40B)`, `SpecNodeRecordV1(32B)`, `SpecActionRecordV1(16B)`）使用显式小端序字节编解码。
2. **受检数学原语**（如 `Px`, `DocPx`, `DevicePx`, `ScaleFactor`, `Affine2D`）：内置有限值与防溢出转换校验，入哈希前折叠 `-0.0 -> +0.0`。
3. **持续演进的跨边界配置（Seam Builder 模式）**（如 `WindowConfig`, `TestConfig`, `Budget`, `PassRequirements`, `CapabilityPolicy`）：**一律私有字段 + `new()` + 按值链式 `with_<field>(mut self, val) -> Self` + 同名/`is_<adj>`/`has_<noun>` 只读访问器**，禁止超过 1 个布尔位置参数（`max-fn-params-bools = 1`）。
4. **不可变输出快照**（如 `ParagraphLayout`, `FramePlan`, `Diagnostic`, `ResolvedStyle`）：私有字段 + 只读视图访问器，持续增长枚举标 `#[non_exhaustive]`。
5. **不透明代际与线性句柄**（如 `ScopeId`, `NodeId`, `RouteId`, `RowKey(NonZeroU64)`, 禁止 `Clone` 的线性 `ResourceLease`）：私有内部表示，杜绝伪造非法零句柄或克隆提前释放。
6. **开放扩展契约**：上述八大扩展家族 Trait。
7. **封闭内部辅助契约**：仅供框架内部实现的公开辅助 Trait（如 `ActionPayload: sealed::Sealed`）一律采用 `sealed::Sealed` 封闭，确保新增内部方法不构成破坏性变更。

深入各扩展子系统请继续阅读：
- [样式层、无样式底座与主题套件](/extensions/headless-base-and-kit)
- [矢量画布、AOT 着色器与外部图层](/extensions/custom-canvas-and-shaders)
- [SpecChunk v1 插件沙箱与宿主校验](/extensions/plugin-sandbox)
