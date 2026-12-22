<!-- @author kongweiguang -->
# 样式层、无样式行为底座与主题组件套件

在大型 UI 框架中，最常见的架构腐化是**循环依赖与视觉耦合**：如果把 `StyleTable` 放在高层视觉组件包 `kpui_kit` 中，底层布局引擎 `kpui_layout` 为了读取内边距和宽高就必须反向依赖 `kpui_kit`，瞬间形成依赖死锁；如果把颜色和圆角写死在基础按钮逻辑里，下游应用想要定制设计系统就只能 Fork 整个组件库。

KPUI 通过**四层严格无环解耦**（`kpui_style` → `kpui_base` → `kpui_kit` → 无 Feature 兄弟组件族 `kpui_dock / kpui_data / kpui_canvas`）从根源消除了这一隐患。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：`StyleId`、`StateMask`（幂等 `.with(flag, enabled)`）、`KeyContextFlags(u64)`、`StyleTable`、`ThemeTokens` 以及三个零 Feature 通用组件族（`kpui_dock`, `kpui_data`, `kpui_canvas`）核心类型。
- **`M1–M3` 引擎实施目标**：完整 `kpui_style` 有限浮点规范化哈希目录与调色板纪元切换、`kpui_base` 焦点退栈与双键和弦引擎、`kpui_kit` 流式 JSONC 主题解析器与全套桌面控件。
:::

## 1. 四层正交架构与无环依赖拓扑

```mermaid
flowchart TD
    Types["kpui_types (StyleId, StateMask, Color)"]
    Style["kpui_style (Tier-1: StyleTable, Palette, ColorVal)"] --> Types
    Kernel["kpui_kernel (Opaque StyleId in 32B Slot)"] --> Types
    Platform["kpui_platform (Normalized Events & Popup Seams)"] --> Types
    Layout["kpui_layout (Resolves LayoutStyle)"] --> Style
    Layout --> Kernel
    Base["kpui_base (Headless Focus, Capture & 32+32 KeyContextFlags)"] --> Kernel
    Base --> Platform
    Kit["kpui_kit (ThemeTokens, JSONC Subset & Styled Controls)"] --> Base
    Kit --> Style
    Kit --> Layout
    Dock["kpui_dock (Zero-Feature Family)"] --> Kit
    Data["kpui_data (Zero-Feature Family)"] --> Kit
    Canvas["kpui_canvas (Zero-Feature Family)"] --> Kit
```

即便用户禁用 `kit` Feature 构建极简应用，依然可以使用 `kpui_style` 声明完整布局与绘制样式，由 `kpui_layout` 和 `kpui_scene` 直接解析！

## 2. Tier-1 `kpui_style`：享元样式表、调色板间接寻址与失效分级

`kpui_style` 仅依赖 `kpui_types`，外部第三方依赖严格为 **0**：

1. **受检享元驻留（`StyleTable`）**：
   - `Slot` 仅保存 4 字节 `StyleId(u32)`。`StyleTable::new()` 与 `Default::default()` 统一保留 `StyleId::DEFAULT`（槽号 `0`），对所有浮点尺寸做有限值规范化校验（拒绝 `NaN` / `Inf` 并折叠 `-0.0` 为 `+0.0`），基于内容哈希 O(1) 去重驻留。10,000 个节点的桌面工作台通常仅需 40～90 条唯一 `StyleEntry`（`< 16 KiB`）。
2. **`ColorVal` 与 `Palette` O(1) 换肤**：
   - 样式字段中的颜色使用 `ColorVal`（既可存字面量预乘 `Color`，也可存指向语义调色板槽位的 `PaletteSlot(u16)`）。
   - 切换明暗主题时，无需重新驻留 `StyleTable`，只需发布新版本 `Palette` 快照（递增 `Revision`）：若未改变字号与边距，仅触发 `DirtyFlags::PAINT | DirtyFlags::DAMAGE`，**0 布局测量**！
3. **幂等伪类变体（`StateMask`）与失效分类**：
   - 每个 `StyleEntry` 携带按优先级排序的 `VariantSet`（`DISABLED > ACTIVE > FOCUS_VISIBLE > SELECTED > HOVER`）。
   - 输入路由一律调用**幂等方法 `mask.with(StateMask::HOVER, true)`**（严禁使用会在重复 Enter/Leave 事件下翻转出错的 `^=` 异或！）。
   - 纯绘制变体（背景色、文字色、边框色）走表现层快路径；改变尺寸或内边距的变体自动升级至 `DirtyFlags::MEASURE`。

## 3. `kpui_base`：零视觉偏见的无样式行为底座

`kpui_base` **严禁硬编码任何颜色、圆角、边框宽度或字号**，专注于攻克桌面交互中最易出错的四大状态机：

1. **指针捕获与热区复核（Semantic Controls）**：按下后捕获指针，移出热区松开不误触，`Disabled` 态阻断激活但保持悬浮提示与无障碍语义可读；直接产出平台无关语义节点（由 `kpui_platform_windows` 统一桥接至 Windows UIA）。
2. **多层浮层退栈与持久焦点归还（Overlay & Focus Stack）**：
   - 打开模态框、命令面板或上下文菜单前，自动压栈记录当前获焦控件的持久身份（`NodeId` / `ReconcileKey`）。
   - 当“模态框内打开下拉框，下拉框旁弹出 Tooltip”时，按 `Esc` 严格逐层退栈；关闭顶层模态框后焦点精确归还至原控件，不中断激活态 `TextSession` 光标与 IME 上下文。
3. **`KeyContextFlags(u64)` 的 `32 + 32` 位命名空间划分**：
   - **低 32 位（Bits `0..32`）**：框架标准交互上下文位（`TEXT_INPUT_FOCUSED`、`OVERLAY_OPEN`、`MODAL_TRAPPED`、`IME_COMPOSING`、`LIST_FOCUSED` 等）；
   - **高 32 位（Bits `32..64`）**：完全开放给下游业务应用自定义（例如 [Kode](https://github.com/kongweiguang/kode) 定义编辑器模式、终端焦点或 Vim Normal/Insert 态），无需字符串表达式解析即可在 `ChordKeymap` 中以单条 CPU 位与指令 `(active & required) == required` 完成快捷键匹配（支持 `Ctrl+K Ctrl+S` 双键和弦、前缀等待提示与超时取消）。

```rust
use kpui::base::{KeyContextFlags, KeyContextPredicate};
use kpui::prelude::*;

/// 下游应用通过受检 app_bit(0..32) 在高 32 位（32..64）定义业务上下文位，并默认排除 IME 组合态与模态阻断。
pub fn matches_editor_shortcut(active: KeyContextFlags) -> Option<bool> {
    let editor_focus = KeyContextFlags::app_bit(0)?;
    let vim_normal = KeyContextFlags::app_bit(1)?;
    let required = KeyContextFlags::TEXT_INPUT_FOCUSED
        .union(editor_focus)
        .union(vim_normal);
    let excluded = KeyContextFlags::IME_COMPOSING.union(KeyContextFlags::MODAL_TRAPPED);
    let predicate = KeyContextPredicate::new(required, excluded);
    Some(predicate.matches(active))
}

pub fn update_hover_idempotent(current: StateMask, hovered: bool) -> StateMask {
    current.with(StateMask::HOVER, hovered)
}

fn main() {
    let styles = StyleTable::new();
    assert_eq!(styles.len(), 1);
    assert!(KeyContextFlags::app_bit(32).is_none());

    let Some(editor_bit) = KeyContextFlags::app_bit(0) else {
        return;
    };
    let Some(vim_bit) = KeyContextFlags::app_bit(1) else {
        return;
    };
    let active = KeyContextFlags::TEXT_INPUT_FOCUSED
        .union(editor_bit)
        .union(vim_bit);
    assert_eq!(matches_editor_shortcut(active), Some(true));
    assert_eq!(
        matches_editor_shortcut(active.union(KeyContextFlags::IME_COMPOSING)),
        Some(false)
    );

    let s1 = update_hover_idempotent(StateMask::NONE, true);
    let s2 = update_hover_idempotent(s1, true);
    assert_eq!(s1, s2);
    assert!(s2.contains(StateMask::HOVER));
}
```

## 4. `kpui_kit`：`ThemeTokens` 与零 `serde` JSONC 主题子集

`kpui_kit` 在 `kpui_base` 与 `kpui_style` 之上提供开箱即用的桌面设计系统：

- **`#[non_exhaustive] ThemeTokens`**：采用 Seam Builder 私有字段封装，覆盖基础表面/边框/焦点色、Git 状态语义色、16 色 ANSI 调色板与 24 个高频语法着色槽位。
- **受控 VS Code JSONC 主题子集解析器**：内置约 350 行零 `serde` 流式解析器，原生支持 `//` 单行注释、`/* */` 块注释与对象/数组尾逗号，解析标准 `colors` 与 `tokenColors` 映射；遇到不支持的扩展字段或畸形语法时返回结构化错误并安全回退默认令牌，绝不崩溃。

## 5. 三大零 Feature 通用兄弟组件族（`crates/families/*`）

重型通用复合控件被隔离在 `crates/families/` 下的三个平行独立 Crate 中：

| 组件族 Crate | Facade 开关 | 通用领域契约 |
| --- | --- | --- |
| `kpui_dock` | `features = ["dock"]` | `DockTree`、`SplitAxis`、`DockTab`、持久 `PanelId` / `PanelDescriptor`，以及**不卸载迁移存活 `ScopeId`** 的分屏拖拽协议 |
| `kpui_data` | `features = ["data"]` | `FlatTreeEntry`、`TreeProjection`、`DataTableModel`，对接百万行动态 `VirtualIndex` 的树/表投影与稳定排序 |
| `kpui_canvas` | `features = ["canvas"]` | `RetainedPathId`、`CanvasPath`、视口相机平移缩放矩阵与空间拾取（Picking） |

::: warning 组件族零 Feature 铁律
1. `kpui_dock`、`kpui_data`、`kpui_canvas` 各自的 `Cargo.toml` 中 **`[features]` 必须严格为空**，且彼此之间零交叉依赖。这彻底避免了 Cargo 因工作区不同目标勾选不同子特性而将组件库重复编译多遍；未勾选时编译耗时与二进制增量均为 **`0 Bytes`**。
2. 具体业务产品能力（如代码编辑器缓冲、伪终端模拟、Git 补丁工作流）严禁塞入 `kpui` 核心组件族，一律在独立下游仓库（如 [Kode](https://github.com/kongweiguang/kode)）基于公开扩展契约实现。
:::
