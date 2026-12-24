<!-- @author kongweiguang -->
# 按钮与选择控件

本页集中展示 `kpui::kit` 中全部**按钮、开关与选择类控件**以及声明式助手 **`SlotWriterExt`** 的完整 API 与可编译示例。

## 1. 声明式快捷助手：`SlotWriterExt`

启用 `kit` Feature 后，引入 `kpui::kit::SlotWriterExt` 即可在 `SlotWriter` 上使用更符合直觉的 `column`、`hstack`、`label` 与 `button` 构建器（全部带 `#[track_caller]` 源码定位）：

| 方法 | 签名要点 | 说明 |
| --- | --- | --- |
| `column` | `(&mut self, key, style, body)` | 发射竖向容器并自动闭合 |
| `hstack` | `(&mut self, key, style, body)` | 发射横向堆叠容器并自动闭合 |
| `label` | `(&mut self, key, style, text)` | 发射单条带样式文本叶子节点 |
| `button` | `(&mut self, key, style, label, action: BoundAction)` | 发射按钮容器 + 文本并直接绑定点击动作 |

## 2. `Button`（文本按钮）

自带指针捕获与禁用取消保护——按下中途调用 `set_disabled(true)` 会立即释放捕获，防止松开鼠标误触发点击。

| 方法 | 作用 |
| --- | --- |
| `Button::new(label)` | 创建启用状态的按钮 |
| `.with_disabled(bool)` / `.set_disabled(bool)` | 设置禁用态（运行时切换会立即取消活跃捕获） |
| `.label()` / `.is_disabled()` / `.can_activate()` | 只读状态查询 |
| `.pointer_down(window, owner, button, inside)` | 启动指针捕获并返 `Option<CaptureLease>` |
| `.pointer_up(button, inside)` | 结束捕获并返 `PointerOutcome`（含 `clicked`） |
| `.emit(writer, key, style)` | 发射容器与带样式文本槽 |

## 3. `IconButton`（图标按钮）

接受一个图标字符（如系统图标字体码点或符号）以及**必填的可读语义标签 `label`**，确保读屏器和 `KUI008` 检查始终能识别按钮用途。

| 方法 | 作用 |
| --- | --- |
| `IconButton::new(icon, label)` | 创建图标按钮并保存无障碍标签 |
| `.with_disabled(bool)` | 设置禁用态 |
| `.icon()` / `.label()` / `.can_activate()` | 只读查询 |
| `.emit(writer, key, style)` | 发射图标文本槽 |

## 4. `Checkbox`（三态复选框）

基于 `kpui_base::CheckboxBase`，原生支持**未选中 / 选中 / 混合（`Mixed`）**三种状态。

| 方法 | 作用 |
| --- | --- |
| `Checkbox::new(label)` | 创建未选中的复选框 |
| `.with_checked(bool)` / `.set_checked(bool)` | 设置选中态并清除混合标记 |
| `.with_mixed(bool)` | 设置不确定/半选状态（树全选场景常用） |
| `.toggle()` | 禁用外切换选中状态 |
| `.is_checked()` / `.is_mixed()` / `.with_disabled(bool)` | 状态查询与禁用 |
| `.emit(writer, key, style)` | 发射状态标记与标签 |

## 5. `RadioOption` 与 `ToggleSwitch`

- **`RadioOption`**：互斥单选行，提供 `new(label)`、`with_selected(bool)`、`with_disabled(bool)`、`select() -> bool`（状态实际改变时返回 `true`）、`is_selected()`、`label()` 与 `emit(...)`。
- **`ToggleSwitch`**：两态拨动开关，提供 `new(label)`、`with_checked(bool)`、`set_checked(bool)`、`toggle() -> bool`、`with_disabled(bool)`、`is_checked()` 与 `emit(...)`。

## 6. `ShortcutBadge`（快捷键徽标）

用于菜单项与工具栏旁展示快捷键序列：`ShortcutBadge::new("Ctrl+S")`、`.with_shortcut(...)`、`.shortcut()`、`.emit(...)`。

## 完整可编译示例

```rust
use kpui::kit::{
    Button, Checkbox, IconButton, RadioOption, ShortcutBadge, SlotWriterExt, ToggleSwitch,
};
use kpui::platform::PointerButton;
use kpui::prelude::*;

fn main() {
    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;

    let mut save = Button::new("Save");
    let window = WindowId::from_raw((1_u64 << 32) | 1);
    let owner = NodeId::from_raw((1_u64 << 32) | 7);
    assert!(save.pointer_down(window, owner, PointerButton::Primary, true).is_some());
    assert!(save.pointer_up(PointerButton::Primary, true).clicked);

    let run = IconButton::new(">", "Run Build");
    let mut remember = Checkbox::new("Remember choice");
    assert!(remember.toggle());
    let mixed = Checkbox::new("Select all").with_mixed(true);
    assert!(mixed.is_mixed());

    let mut dark_radio = RadioOption::new("Dark");
    assert!(dark_radio.select());

    let mut auto_save = ToggleSwitch::new("Auto Save").with_checked(false);
    assert!(auto_save.toggle());

    let badge = ShortcutBadge::new("Ctrl+S");

    writer.column(NodeKey::from_str("demo/root"), style, |ui| {
        ui.hstack(NodeKey::from_str("demo/actions"), style, |ui| {
            save.emit(ui, NodeKey::from_str("demo/save"), style);
            run.emit(ui, NodeKey::from_str("demo/run"), style);
            badge.emit(ui, NodeKey::from_str("demo/badge"), style);
        });
        remember.emit(ui, NodeKey::from_str("demo/remember"), style);
        mixed.emit(ui, NodeKey::from_str("demo/mixed"), style);
        dark_radio.emit(ui, NodeKey::from_str("demo/radio"), style);
        auto_save.emit(ui, NodeKey::from_str("demo/switch"), style);
    });

    assert!(writer.finish().is_ok());
}
```

下一步：[输入框与表单控件](/components/inputs-and-forms/)。
