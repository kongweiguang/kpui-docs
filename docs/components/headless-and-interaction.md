<!-- @author kongweiguang -->
# 无样式底座与交互

`kpui_base` 提供了桌面 UI 中最容易写错、但与具体皮肤完全无关的交互原子。**`kpui_kit` 自身就是建立在 `kpui_base` 之上的**，你也可以用它零阻力构建品牌风格完全自定义的新控件。

## 1. 语义原子（Atoms）

- **`ButtonBase` / `IconButton`、`CheckboxBase`、`ToggleBase`、`TabBase`、`MenuItemBase`、`SplitterBase`**
- 统一管理指针捕获租约（`CaptureLease`）、按下/移出/松开判定（`PointerOutcome`）与禁用态取消逻辑；
- 提供标准 `SemanticRole`、`AccessibleMeta` 与 `AccessibleStates`，天然对接 Windows UIA 无障碍树与无头 `KUI008` 校验。

## 2. 键盘焦点导航与焦点陷阱

- **`FocusNavigator`**：按 `FocusDirection` 与 `FocusPolicy` 在 `FocusGroup` 之间移动焦点，避免 `KUI009` 不可达控件问题；
- **`FocusTrap`**：在模态弹窗打开时把 `Tab` / `Shift+Tab` 锁在弹窗内部，关闭时自动恢复打开前的 `FocusTarget`。

## 3. 和弦快捷键与输入法避让（`ChordKeymap`）

支持类似 VS Code 的多键和弦快捷键（如 `Ctrl+K Ctrl+S`），并通过 `KeyContextFlags`（32 位框架标志 + 32 位应用自定义标志）精确控制生效上下文：

```rust
use kpui::base::{KeyContextFlags, KeyContextPredicate};

fn main() {
    let editor_shortcut = KeyContextPredicate::when_not_composing(
        KeyContextFlags::TEXT_INPUT_FOCUSED,
    );

    let normal_typing = KeyContextFlags::TEXT_INPUT_FOCUSED;
    let ime_active = KeyContextFlags::TEXT_INPUT_FOCUSED.union(KeyContextFlags::IME_COMPOSING);

    assert!(editor_shortcut.matches(normal_typing));
    assert!(!editor_shortcut.matches(ime_active));
}
```

> 使用 `KeyContextPredicate::when_not_composing(...)` 可以保证用户在打中文拼音时，按 `Enter` / `Space` / `Esc` 优先交给输入法候选框，而不会误触发全局快捷键。

## 4. 浮层栈与智能定位（`OverlayStack` & `AnchoredPositioner`）

- **`OverlayStack`**：集中管理 `Dialog`、`Popover`、`ContextMenu` 的层级堆叠、`Esc` 逐层关闭（`EscapeOutcome`）、外部点击拦截（`OutsidePressOutcome`）与背景命中屏蔽；
- **`AnchoredPositioner`**：根据锚点矩形、弹窗尺寸与屏幕可用空间，配合 `AnchorCollisionPolicy` 自动翻转或贴边，避免右键菜单和下拉框跑出屏幕外；
- **`DragDropCoordinator`**：统一处理内部面板拖拽与外部文件拖入（`ExternalFileDrop`），支持明确的取消原因与提交回调。

下一步：[分屏、树表与矢量画布](/components/dock-data-canvas/)。
