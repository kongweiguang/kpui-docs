<!-- @author kongweiguang -->
# Inputs & Forms

`kpui::kit` ships three desktop form controls—**`TextInput`**, **`SearchInput`**, and **`DropdownSelect`**—built on KPUI's reversible `TextSession` for safe CJK IME composition, undo support, and explicit sensitive-data redaction.

## 1. `TextInput`

| Method | Purpose |
| --- | --- |
| `TextInput::new(text)` | Creates an input backed by a reversible `TextSession` |
| `.with_flags(InputFlags)` / `.with_sensitive(bool)` | Marks contents as sensitive (`InputFlags::SENSITIVE`) |
| `.is_sensitive()` / `.redacted_value()` | Returns `"[REDACTED]"` for sensitive fields |
| `.session()` / `.session_mut()` | Direct access to selection, caret, and text |
| `.begin_composition()` / `.update_composition(text)` | Starts/updates provisional IME preedit (not added to undo) |
| `.cancel_composition()` | Cancels IME preedit and **restores the prior selection** |
| `.commit_composition(text)` | Commits text as one undoable edit |
| `.undo()` | Reverts the last committed composition |
| `.emit(writer, key, style)` | Emits text or `"[REDACTED]"` |

## 2. `SearchInput`

`set_query(query)` safely cancels any active IME preedit before replacing the entire query string—preventing leftover composition text from leaking into search filters.

| Method | Purpose |
| --- | --- |
| `SearchInput::new()` / `Default::default()` | Creates an empty search box |
| `.query()` | Returns the current query string |
| `.set_query(query)` | Cancels active preedit and replaces the query |
| `.emit(writer, key, style)` | Emits search affordance + query |

## 3. `DropdownSelect`

Owned option list with bounds-checked selection.

| Method | Purpose |
| --- | --- |
| `DropdownSelect::new(options)` | Creates an unselected dropdown from `Vec<String>` |
| `.with_selected(index)` / `.select(index) -> bool` | Selects only valid in-range indices |
| `.options()` / `.selected_index()` / `.selected_label()` | Read-only option queries |
| `.emit(writer, key, style)` | Emits the selected option label |

## Complete Compiling Example

```rust
use kpui::kit::{DropdownSelect, InputFlags, SearchInput, TextInput};
use kpui::prelude::*;
use kpui::text::session::Selection;

fn main() -> Result<(), kpui::text::TextError> {
    // 1. Sensitive input + IME cancel + commit + undo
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

Next: [Overlays & Feedback](/en/components/overlays-and-feedback/).
