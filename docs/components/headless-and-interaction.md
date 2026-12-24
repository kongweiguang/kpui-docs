<!-- @author kongweiguang -->
# 无样式底座与交互

`kpui_base` 提供了桌面 UI 中最容易写错、但与具体皮肤完全无关的交互原子。**`kpui_kit` 全部 15 个控件都建立在 `kpui_base` 之上**，你也可以直接用它打造完全自定义外观的组件库。

## 1. 核心能力矩阵

| 模块 | 主要类型 | 解决的问题 |
| --- | --- | --- |
| **语义原子（`atoms`）** | `ButtonBase`、`CheckboxBase`、`ToggleBase`、`TabBase`、`MenuItemBase`、`SplitterBase` | 指针捕获租约（`CaptureLease`）、按下/移出/松开判定、禁用取消与无障碍语义（`SemanticRole`） |
| **焦点导航（`focus_nav`）** | `FocusNavigator`、`FocusGroup`、`FocusTrap`、`FocusTarget` | 方向键 / `Tab` 焦点遍历、模态弹窗焦点陷阱与关闭时焦点恢复 |
| **和弦快捷键（`keymap`）** | `ChordKeymap`、`KeyStroke`、`KeyChord`、`KeyContextFlags`、`KeyContextPredicate` | 多键和弦（`Ctrl+K Ctrl+S`）、32 框架位 + 32 应用位上下文与中文 IME 避让 |
| **浮层栈（`overlay`）** | `OverlayStack`、`DialogBase`、`PopoverBase`、`ContextMenuBase` | 堆叠顺序、`Esc` 逐层关闭、外部点击拦截与背景命中屏蔽 |
| **锚点定位（`positioner`）** | `AnchoredPositioner`、`Placement`、`AnchorCollisionPolicy` | 右键菜单/下拉框靠近屏幕边缘时自动翻转或贴边 |
| **拖拽协调（`drag_drop`）** | `DragDropCoordinator`、`DragKind`、`ExternalFileDrop` | 内部面板拖拽与系统外部文件拖入的统一提交/取消状态机 |

## 2. 和弦快捷键与输入法避让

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

> `KeyContextPredicate::when_not_composing(...)` 保证打拼音时 `Enter` / `Space` / `Esc` 优先交给输入法候选框，绝不误触发快捷键。

## 3. 浮层栈与 `Esc` 逐层退栈

```rust
use kpui::base::{EscapeOutcome, KeyContextFlags, OverlayKind, OverlayStack};

fn main() {
    let mut stack = OverlayStack::new();
    assert!(stack.push(OverlayKind::ContextMenu, None));
    assert_eq!(stack.len(), 1);
    assert!(matches!(
        stack.handle_escape(KeyContextFlags::GLOBAL),
        EscapeOutcome::Dismissed { .. }
    ));
    assert!(stack.is_empty());
}
```

## 4. `OverlayStack` 与焦点陷阱联动

模态弹窗打开时调用 `push_modal(trap, saved_focus)`：

- `blocks_background_hit_testing()` 立即返回 `true`，阻断点击穿透到后方页面；
- 按 `Esc` 关闭弹窗后，自动把焦点归还给 `saved_focus` 记录的触发按钮；
- 配合 `kpui_base::AccessibleMeta` 直接对接 Windows UIA 无障碍树，轻松通过 `KUI008` 与 `KUI009` 检查。

下一步：[分屏、树表与矢量画布](/components/dock-data-canvas/)。
