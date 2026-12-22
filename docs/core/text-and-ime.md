<!-- @author kongweiguang -->
# 双轨字体排版、单一事实源 `Arc<ParagraphLayout>` 与中文 IME 会话

文字塑形与中日韩（CJK）输入法是原生桌面框架品质的分水岭，同时也是二进制体积失控的重灾区（捆绑全套 `icu_*` 静态断行与归一化大字典动辄增加 4～6 MB）。KPUI 通过 `TextBackend: Debug + Send + Sync + 'static` 双轨策略、`ParagraphLayout::build_checked` 不可变单一事实源与工业级 `TextSession` 状态机实现了零字典膨胀与零像素毛刺。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：`TextProfile`、`ParagraphMetrics` 派生摘要、`TextBackend` 并发安全契约、`ParagraphLayout::build_checked` 公开受检构造器、`Q6`（`1/64 px`）物理光栅字号以及 UTF-16 安全边界校验辅助函数。
- **`M2–M3` 引擎实施目标**：返回完整 `Arc<ParagraphLayout>`（含富文本跨度 `TextSpanStyle`、双向光标亲和力映射与 `GlyphCacheId`）的 `DirectWrite` / `PinnedPortable` 后端、六级双账本有界缓存及 `TextSession` 中文 IME 事务机。
:::

## 1. `TextBackend` 双轨排版策略与并发契约

| 维度 | `TextProfile::Native`（Windows 生产默认） | `TextProfile::PinnedPortable`（无头测试与便携构建） |
| --- | --- | --- |
| **实现 Crate** | `kpui_text_windows` | `kpui_text_portable` |
| **底层塑形与回退** | 操作系统常驻 `DirectWrite`（全球系统字库回退 + 编程连字 `->`, `!=`） | `HarfRust` + `Skrifa` + 固定版本与许可证的微测试字体清单 |
| **内置字典/字库体积** | **0 KB**（仅约 180 KB 薄 COM 调用胶水） | 仅在 `kpui_test` 或显式开启 `text-portable` 时参与编译，绝不进入生产包 |
| **并发与确定性** | `supports_background_shaping() -> true`，8 步锁外塑形 `std::sync::RwLock` | 跨 Windows 工作站与 Linux CI 容器 **100% 比特级确定性折行与光栅** |

```rust ignore
pub trait TextBackend: core::fmt::Debug + Send + Sync + 'static {
    fn profile(&self) -> TextProfile;

    /// 声明后端是否支持在工作线程池并发调用 `layout_paragraph`（线程亲和后端返回 false）。
    fn supports_background_shaping(&self) -> bool;

    fn layout_paragraph(
        &self,
        request: &ParagraphRequest,
    ) -> Result<Arc<ParagraphLayout>, TextError>;

    fn rasterize(&self, request: &GlyphRasterRequest) -> Result<GlyphBitmap, TextError>;
}
```

## 2. 排版唯一事实源：`Arc<ParagraphLayout>` 与 `ParagraphLayout::build_checked`

框架内严禁“布局测量算一套、渲染绘制画一套、鼠标点击猜一套”。`TextBackend::layout_paragraph(&ParagraphRequest)` 的**唯一权威输出是不可变引用计数对象 `Arc<ParagraphLayout>`**，而轻量结构体 `ParagraphMetrics` 只是从 `layout.metrics()` 导出的只读测量摘要视图！

为满足严格的开闭原则（OCP），`ParagraphLayout` 字段保持私有封装的同时提供公开受检构建器 **`ParagraphLayout::build_checked`**，允许任何第三方自定义 `TextBackend` 传入自有字形运行（`PositionedGlyphRun`）、视觉行表、BiDi 嵌入级别、字素簇边界与双向光标映射表，由构造器统一校验硬换行切分、UTF-8 标量边界单调性与 `ink_bounds` 包容性后铸造 `Arc<ParagraphLayout>`。

```mermaid
flowchart TD
    Req["ParagraphRequest (SharedText + 默认字体/字号/Locale/Features + 多段 TextSpanStyle + Scale)"]
    Req --> Backend["TextBackend::layout_paragraph() -> ParagraphLayout::build_checked(...)"]
    Backend --> SSOT["唯一事实源: Arc<ParagraphLayout>"]
    SSOT --> C1["kpui_layout: 读取 metrics().advance_bounds 与首末行基线"]
    SSOT --> C2["kpui_scene: 提取 Q6 GlyphCacheId 逻辑字形序列 & 用 ink_bounds 算脏区"]
    SSOT --> C3["TextSession / HitTest: 全视觉 Run 双向 Bidi 光标亲和力命中与选区矩形"]
    SSOT --> C4["kpui_diagnostics: 对比父裁剪框判定 KUI004 意外裁切"]
```

### `ParagraphLayout` 核心结构契约

1. **多样式行内富文本跨度（`TextSpanStyle`）与硬换行铁律**：单段内原生支持多段语法高亮颜色、粗斜体字重、OpenType 连字特性与行内代码字体切换；无论是否开启软折行，`\n`、`\r\n`、`U+2028`、`U+2029` 无条件切分视觉行（末尾 `"a\n"` 产出第 2 个空视觉行）。
2. **`advance_bounds` vs 悬挑安全 `ink_bounds`**：
   - `advance_bounds`：排版步进占位框，专供 `kpui_layout` 排布相邻兄弟节点；
   - `ink_bounds`：包含斜体字悬挑（如斜体 *`f`* 超出步进框 2～5 px）、连字与组合音标外溢的真实笔墨包围盒，专供 `kpui_scene` 计算 `DamageRect` 脏区并集，彻底根除光标移动后的边缘残影。
3. **双向混排（BiDi）与全视觉 Run 光标亲和力映射**：
   - 在软折行折点或双向文字交界处，同一 UTF-8 偏移对应两个视觉光标坐标。`ParagraphLayout` 遍历行内全部视觉 Run 维护 `logical_to_visual` / `visual_to_logical` 与 `CaretAffinity`（`Upstream` vs `Downstream`）及扩展字素簇边界。
4. **全链路统一 `Q6`（`1/64 px`）物理光栅字号与完备缓存键**：
   - `GlyphRasterKey`、`ShapeKey` 与 `ParagraphKey` 统一采用 **`Q6`（`26.6` 定点，`1/64` 物理像素 `round(em_px * scale * 64)`）** 物理字号精度，并将默认字体族、默认字号、Locale、OpenType 特性、合成粗斜体（Italic Slant）、4 档水平亚像素相位（`0..4`）等所有影响排版的输入完整纳入键判等，根除斜体字宽变化或混合 DPI 切换导致的缓存串台。
5. **六级双账本有界缓存（`768 KiB` 默认上限）**：
   - `TextCacheLedger` 同时计量 **LRU 驻留字节（`resident_bytes`）** 与 **外部布局/场景持有的 `Arc<ParagraphLayout>` 钉住字节（`externally_pinned_bytes`）**。默认桌面配置 `TextCacheBudget::compact_ui()` 总上限严格锁定为 **`786,432 B`（`768 KiB`）**（纳入 10k 节点 `3.00 MiB` 框架总堆预算；多文档工作台可显式切换至 `~2.69 MiB` `workbench()` 档）。

## 3. 生产级中文 IME 会话：`TextSession`、选区恢复与 `ime_session_id`

`kpui_text::TextSession` 在内核级统一收口中文输入法在选区替换、中途取消、失焦切换与同步坐标查询上的边界情况（异常区间或陈旧会话上报 `KUI022`）：

1. **带文档版本的 UTF-16 <-> UTF-8 校验与字素簇导航**：
   - 跨 Win32 TSF/IMM32 边界传入的 UTF-16 区间先核对文档 `Revision` 并拒绝分裂高低代理对；方向键按完整扩展字素簇（如 25 字节 ZWJ Emoji 一步跨过）移动。
2. **IME `Cancel` 精确恢复原被替换选区 & 原子撤销**：
   - 选中代码直接敲拼音预编辑时，`TextSession` 快照原被替换文本与选区：中途 `UpdateComposition` 不污染 `Undo` 栈；按 `Esc` 触发 **IME `Cancel`** 时 **100% 原样恢复被替换文本与选区高亮**；最终 `CommitComposition` 仅写入 1 条原子撤销事务。
3. **`ime_session_id` 去重与 `CPS_CANCEL` 失焦收尾**：
   - 单调递增的 `ime_session_id` 过滤重复提交与跨焦点陈旧回调（`KUI022`）；失焦（`WM_KILLFOCUS`）或关页时立即终结会话并调用 `ImmNotifyIME(..., CPS_CANCEL)` 清理系统组合下划线。
4. **无锁只读候选框快照（`CommittedTextSnapshot`）**：
   - 每帧布局或滚动后发布屏幕物理像素光标框，`WndProc` 同步响应 `WM_IME_REQUEST(IMR_QUERYCHARPOSITION)` 时直接无锁读取快照返回，**零第三方锁依赖、零内核重入**。
