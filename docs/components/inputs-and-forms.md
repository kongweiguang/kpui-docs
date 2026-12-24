<!-- @author kongweiguang -->
# 输入框与表单控件

`kpui::kit` 提供了三个面向桌面应用的输入与选择控件：**`TextInput`**、**`SearchInput`** 与 **`DropdownSelect`**。它们统一建立在可回滚的 `TextSession` 上，天然支持中文输入法组合态保护、撤销与敏感字段脱敏。

## 1. `TextInput`（单行文本输入框）

| 方法 | 作用 |
| --- | --- |
| `TextInput::new(text)` | 创建包含初始文本的输入会话 |
| `.with_flags(InputFlags)` / `.with_sensitive(bool)` | 标记敏感字段（`InputFlags::SENSITIVE`） |
| `.is_sensitive()` / `.redacted_value()` | 敏感字段对外统一返回 `"[REDACTED]"` |
| `.session()` / `.session_mut()` | 访问底层可逆 `TextSession`（选区、光标、文本） |
| `.begin_composition()` / `.update_composition(text)` | 开启并更新 IME 组合态（不写入撤销栈） |
| `.cancel_composition()` | 取消组合态并**恢复原选区内容** |
| `.commit_composition(text)` | 提交组合结果并记为单次可撤销编辑 |
| `.undo()` | 撤销最近一次提交 |
| `.emit(writer, key, style)` | 发射文本或 `"[REDACTED]"` 脱敏占位符 |

## 2. `SearchInput`（搜索框）

专门为工具栏、侧边栏过滤与列表检索封装：`set_query(query)` 会**先安全取消正在进行的 IME 组合态**，再整体替换查询字符串，避免输入法残留字符混入搜索词。

| 方法 | 作用 |
| --- | --- |
| `SearchInput::new()` / `Default::default()` | 创建空查询搜索框 |
| `.query()` | 返回当前查询文本 |
| `.set_query(query)` | 取消活跃预编辑并替换查询文本 |
| `.emit(writer, key, style)` | 发射搜索标记与当前查询词 |

## 3. `DropdownSelect`（下拉选择器）

内置越界检查的选项列表，支持通过 `select(index)` 安全更新当前选项。

| 方法 | 作用 |
| --- | --- |
| `DropdownSelect::new(options)` | 从 `Vec<String>` 创建未选中下拉框 |
| `.with_selected(index)` / `.select(index) -> bool` | 仅当下标合法时更新选中态 |
| `.options()` / `.selected_index()` / `.selected_label()` | 只读查询选项与当前标签 |
| `.emit(writer, key, style)` | 发射当前选中项标签 |

## 完整可编译示例

```rust
use kpui::kit::{DropdownSelect, InputFlags, SearchInput, TextInput};
use kpui::prelude::*;
use kpui::text::session::Selection;

fn main() -> Result<(), kpui::text::TextError> {
    // 1. Sensitive input + IME composition cancel + commit + undo
    let mut secret = TextInput::new("draft").with_flags(InputFlags::SENSITIVE);
    assert!(secret.is_sensitive());
    assert_eq!(secret.redacted_value(), "[REDACTED]");

    secret.session_mut().set_selection(Selection::new(0, 5))?;
    secret.begin_composition()?;
    secret.update_composition("pin")?;
    assert_eq!(secret.session().text(), "pin");
    secret.cancel_composition()?;
    assert_eq!(secret.session().text(), "draft");

    secret.begin_composition()?;
    secret.update_composition("final")?;
    secret.commit_composition("final")?;
    assert_eq!(secret.session().text(), "final");
    assert!(secret.undo());
    assert_eq!(secret.session().text(), "draft");

    // 2. Search field with safe query replacement
    let mut search = SearchInput::new();
    search.set_query("button")?;
    assert_eq!(search.query(), "button");

    // 3. Bounds-checked dropdown select
    let mut theme = DropdownSelect::new(vec!["Dark".to_owned(), "Light".to_owned()]);
    assert!(!theme.select(99));
    assert!(theme.select(1));
    assert_eq!(theme.selected_label(), Some("Light"));

    let mut writer = SlotWriter::new();
    secret.emit(&mut writer, NodeKey::from_str("form/secret"), StyleId::DEFAULT);
    search.emit(&mut writer, NodeKey::from_str("form/search"), StyleId::DEFAULT);
    theme.emit(&mut writer, NodeKey::from_str("form/theme"), StyleId::DEFAULT);
    assert!(writer.finish().is_ok());
    Ok(())
}
```

下一步：[菜单、弹窗与提示反馈](/components/overlays-and-feedback/)。
