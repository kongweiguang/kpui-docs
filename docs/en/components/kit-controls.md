<!-- @author kongweiguang -->
# Built-in Controls

With the default `kit` feature enabled, `kpui::kit` ships monomorphic desktop controls with built-in pointer capture safety and accessible semantics. Every control emits directly into `SlotWriter` via `.emit(&mut writer, key, style)`.

## Control Overview

| Category | Controls | Purpose |
| --- | --- | --- |
| **Actions** | `Button`, `IconButton`, `ShortcutBadge` | Buttons, icon actions with required labels, shortcut badges |
| **Selection** | `Checkbox`, `RadioOption`, `ToggleSwitch` | Checkboxes, radio options, instant toggles |
| **Layout & Scroll** | `Splitter`, `Scrollbar` | Draggable split handles, proportional scrollbars |
| **Inputs** | `TextInput`, `SearchInput`, `DropdownSelect` | Single-line IME-safe input, search box, dropdown select |
| **Overlays** | `Menu`, `ModalShell`, `Toast`, `CommandPaletteShell` | Menus, modals, toast notifications, command palette |

## 1. Composing a Toolbar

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

## 2. Capture & Accessibility Safety

- Disabling a `Button` mid-press (`set_disabled(true)`) cancels the active pointer capture immediately so releasing the mouse never fires a stale click.
- `IconButton::new(icon, label)` requires a separate accessible label so screen readers and `KUI008` checks always know what the control does.
- `TextInput` supports `InputFlags::SENSITIVE` to redact secrets from diagnostics and MCP inspection.

## 3. Overlay Shells

- `ModalShell::new(title, body)` pairs with `kpui_base::OverlayStack` for focus trapping and `Esc` dismissal.
- `CommandPaletteShell::new()` provides a keyboard-first foundation for `Ctrl+Shift+P` palettes.
- `Toast` supports `Info`, `Success`, `Warning`, and `Error` variants with optional `duration_ms` auto-dismiss (`0` stays until dismissed).

Next: [Headless & Interaction](/en/components/headless-and-interaction/).
