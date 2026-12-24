<!-- @author kongweiguang -->
# 菜单、弹窗与提示反馈

KPUI 的浮层与反馈控件包含 **`Menu`**、**`ModalShell`**、**`CommandPaletteShell`** 和 **`Toast`**。它们把可见性、选中索引环绕、浮层栈注册与消息严重级别集中收敛在纯整型/零泛型结构里，方便无头测试与主题定制。

## 1. `Menu`（菜单）

内部为每个选项维护一个 `kpui_base::MenuItemBase` 行为记录，`move_selection(delta)` 采用**先取模再推进**的环绕算法，即使传入 `isize::MAX` 或 `isize::MIN` 也不会溢出崩溃。

| 方法 | 作用 |
| --- | --- |
| `Menu::new(items)` | 创建关闭状态的菜单 |
| `.set_open(bool)` / `.is_open()` | 控制菜单显隐（保留当前选中索引） |
| `.select(index) -> bool` | 菜单打开且索引合法时选中并同步勾选项 |
| `.move_selection(delta: isize)` | 环绕移动高亮行并返回新索引 |
| `.selected_index()` / `.emit(...)` | 打开时发射全部菜单项 |

## 2. `ModalShell`（模态弹窗外壳）

将标题、正文与开关状态交给业务状态所有，配合 `kpui_base::FocusTrap` 与 `OverlayStack` 实现完整的模态焦点陷阱与 `Esc` 关闭。

| 方法 | 作用 |
| --- | --- |
| `ModalShell::new(title, body)` | 创建关闭状态的弹窗外壳 |
| `.open()` / `.close()` / `.is_open()` / `.title()` | 控制显隐并读取标题 |
| `.emit(writer, key, style)` | 仅在打开时发射标题与正文槽 |

## 3. `CommandPaletteShell`（命令面板）

内置私有 `OverlayStack`，打开时幂等入栈（`OverlayKind::ContextMenu`），关闭时自动响应 `Esc` 退栈，适合实现类似 VS Code `Ctrl+Shift+P` 的命令面板。

| 方法 | 作用 |
| --- | --- |
| `CommandPaletteShell::new()` | 创建关闭状态的空面板 |
| `.open()` / `.close()` / `.is_open()` | 幂等管理内部浮层栈与显隐 |
| `.set_query(query)` / `.query()` | 更新查询词（自动清空旧选中） |
| `.set_results(results)` | 更新过滤结果列表（越界时自动清空选中） |
| `.select(index)` / `.selected_result()` | 选择并返回对应命令文本 |
| `.emit(writer, key, style)` | 仅在打开时发射查询框与结果列表 |

## 4. `Toast` 与 `ToastKind`（轻提示）

支持 `ToastKind::{Info, Success, Warning, Error}` 四种语义级别以及明确的自动消失预算 `duration_ms`（`0` 表示常驻直到用户关闭）。

| 方法 | 作用 |
| --- | --- |
| `Toast::new(message)` | 创建默认 `Info` 提示（常驻、可关闭） |
| `.with_kind(ToastKind)` | 设置严重级别 |
| `.with_duration_ms(u32)` | 设置自动关闭毫秒数 |
| `.with_dismissible(bool)` | 设置是否允许手动关闭 |
| `.message()` / `.kind()` / `.duration_ms()` / `.is_dismissible()` | 只读查询 |
| `.emit(writer, key, style)` | 发射消息文本槽 |

## 完整可编译示例

```rust
use kpui::kit::{CommandPaletteShell, Menu, ModalShell, Toast, ToastKind};
use kpui::prelude::*;

fn main() {
    let mut menu = Menu::new(vec!["Open".to_owned(), "Close".to_owned()]);
    menu.set_open(true);
    assert!(menu.select(1));
    assert_eq!(menu.move_selection(1), Some(0));

    let mut modal = ModalShell::new("Confirm", "Delete selected item?");
    modal.open();
    assert!(modal.is_open());

    let mut palette = CommandPaletteShell::new();
    palette.open();
    palette.set_query("open");
    palette.set_results(vec!["Open File".to_owned(), "Open Settings".to_owned()]);
    assert_eq!(palette.select(0), Some("Open File"));

    let toast = Toast::new("Export finished")
        .with_kind(ToastKind::Success)
        .with_duration_ms(3000)
        .with_dismissible(true);

    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;
    menu.emit(&mut writer, NodeKey::from_str("ov/menu"), style);
    modal.emit(&mut writer, NodeKey::from_str("ov/modal"), style);
    palette.emit(&mut writer, NodeKey::from_str("ov/palette"), style);
    toast.emit(&mut writer, NodeKey::from_str("ov/toast"), style);
    assert!(writer.finish().is_ok());

    palette.close();
    assert!(!palette.is_open());
}
```

下一步：[分割条、滚动条与图标光标](/components/layout-controls/)。
