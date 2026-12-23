<!-- @author kongweiguang -->
# 内置桌面控件

启用默认 Feature `kit` 后，`kpui::kit` 提供了一套单态化、无泛型视图膨胀、自带指针捕获与无障碍语义的桌面常用控件。每个控件都通过 `.emit(&mut writer, key, style)` 直接向 `SlotWriter` 发射槽位。

## 控件总览

| 分类 | 控件 | 主要用途 |
| --- | --- | --- |
| **基础操作** | `Button`、`IconButton`、`ShortcutBadge` | 主/次操作按钮、带无障碍标签的图标按钮、快捷键徽标 |
| **选择与开关** | `Checkbox`、`RadioOption`、`ToggleSwitch` | 布尔复选、单选选项、即时开关 |
| **布局与滚动** | `Splitter`、`Scrollbar` | 可拖拽分割条、比例滚动条 |
| **文本与选择** | `TextInput`、`SearchInput`、`DropdownSelect` | 单行输入（含 IME 与脱敏）、搜索框、下拉选择 |
| **浮层与反馈** | `Menu`、`ModalShell`、`Toast`、`CommandPaletteShell` | 上下文/下拉菜单、模态弹窗、轻提示、命令面板 |

## 1. 组合表单与工具栏示例

```rust
use kpui::kit::{Button, DropdownSelect, IconButton, SearchInput, ShortcutBadge, Toast, ToastKind};
use kpui::prelude::*;

fn build_toolbar(writer: &mut SlotWriter) {
    let save = Button::new("Save");
    let run = IconButton::new("play", "Run Project");
    let badge = ShortcutBadge::new("Ctrl+S");
    let search = SearchInput::new();
    let theme_select = DropdownSelect::new(vec!["Dark".into(), "Light".into()]).with_selected(0);
    let toast = Toast::new("Saved successfully")
        .with_kind(ToastKind::Success)
        .with_duration_ms(2500);

    writer.container(NodeKey::from_str("toolbar"), StyleId::DEFAULT, |ui| {
        save.emit(ui, NodeKey::from_str("btn/save"), StyleId::DEFAULT);
        run.emit(ui, NodeKey::from_str("btn/run"), StyleId::DEFAULT);
        badge.emit(ui, NodeKey::from_str("badge/save"), StyleId::DEFAULT);
        search.emit(ui, NodeKey::from_str("input/search"), StyleId::DEFAULT);
        theme_select.emit(ui, NodeKey::from_str("select/theme"), StyleId::DEFAULT);
        toast.emit(ui, NodeKey::from_str("toast/saved"), StyleId::DEFAULT);
    });
}

fn main() {
    let mut writer = SlotWriter::new();
    build_toolbar(&mut writer);
    assert!(writer.finish().is_ok());
}
```

## 2. 指针捕获与禁用保护

所有交互控件（例如 `Button`）内部都直接复用 `kpui_base` 的行为模型：

- 当按钮在按下途中被切为 `set_disabled(true)` 时，会**立即取消当前指针捕获**，防止松开鼠标时误触发点击；
- `IconButton::new(icon, label)` 强制要求单独传入语义 `label`，确保读屏器和 `KUI008` 诊断器能识别按钮作用；
- `TextInput` 支持 `InputFlags::SENSITIVE`，用于密码和密钥字段，自动在诊断与 MCP 输出中脱敏。

## 3. 浮层外壳（Menu / Modal / CommandPalette）

`Menu`、`ModalShell` 与 `CommandPaletteShell` 结合了 `kpui_base::OverlayStack` 的栈式管理能力：

- `ModalShell::new(title, body)` 支持模态焦点陷阱与 `Esc` 关闭；
- `CommandPaletteShell::new()` 提供类似 VS Code `Ctrl+Shift+P` 的命令面板基础模型；
- `Toast` 支持 `Info` / `Success` / `Warning` / `Error` 四种 `ToastKind` 与 `duration_ms` 自动消失预算（`0` 表示常驻直到用户关闭）。

如果你想完全自定义控件外观但复用 KPUI 经过验证的交互逻辑，请看下一章 [无样式底座与交互](/components/headless-and-interaction/)。
