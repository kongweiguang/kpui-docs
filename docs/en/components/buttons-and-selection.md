<!-- @author kongweiguang -->
# Buttons & Selection

Complete API reference and runnable examples for KPUI's **declarative `SlotWriterExt` helpers** and all **action, toggle, and selection controls** in `kpui::kit`.

## 1. Declarative Helpers: `SlotWriterExt`

With the default `kit` feature enabled, import `kpui::kit::SlotWriterExt` to emit concise layouts and buttons directly on `SlotWriter` (with `#[track_caller]` diagnostics):

| Method | Signature | Description |
| --- | --- | --- |
| `column` | `(&mut self, key, style, body)` | Emits a vertical container and closes it cleanly |
| `hstack` | `(&mut self, key, style, body)` | Emits a horizontal stack container and closes it cleanly |
| `label` | `(&mut self, key, style, text)` | Emits one styled text leaf |
| `button` | `(&mut self, key, style, label, action: BoundAction)` | Emits a container + label and binds the click action |

## 2. `Button`

Capture-safe text button—calling `set_disabled(true)` mid-press immediately cancels active pointer capture so releasing the mouse never fires a stale click.

| Method | Purpose |
| --- | --- |
| `Button::new(label)` | Creates an enabled button |
| `.with_disabled(bool)` / `.set_disabled(bool)` | Updates disabled state and cancels active capture |
| `.label()` / `.is_disabled()` / `.can_activate()` | Read-only state queries |
| `.pointer_down(window, owner, button, inside)` | Starts pointer capture (`Option<CaptureLease>`) |
| `.pointer_up(button, inside)` | Completes capture (`PointerOutcome` with `clicked`) |
| `.emit(writer, key, style)` | Emits container + styled text slot |

## 3. `IconButton`

Accepts an icon glyph string (e.g. system icon font codepoint or symbol) alongside a **required accessible `label`** so screen readers and `KUI008` always know the action name.

| Method | Purpose |
| --- | --- |
| `IconButton::new(icon, label)` | Creates an icon button with an accessible label |
| `.with_disabled(bool)` | Sets disabled state |
| `.icon()` / `.label()` / `.can_activate()` | Read-only queries |
| `.emit(writer, key, style)` | Emits the icon glyph slot |

## 4. `Checkbox` (Tri-State)

Backed by `kpui_base::CheckboxBase` with **unchecked, checked, and mixed (`Mixed`)** states.

| Method | Purpose |
| --- | --- |
| `Checkbox::new(label)` | Creates an unchecked checkbox |
| `.with_checked(bool)` / `.set_checked(bool)` | Sets binary checked state (clears mixed) |
| `.with_mixed(bool)` | Sets indeterminate/mixed state |
| `.toggle()` | Toggles state unless disabled |
| `.is_checked()` / `.is_mixed()` / `.with_disabled(bool)` | Queries and disabled state |
| `.emit(writer, key, style)` | Emits state marker + label |

## 5. `RadioOption` & `ToggleSwitch`

- **`RadioOption`**: `new(label)`, `with_selected(bool)`, `with_disabled(bool)`, `select() -> bool`, `is_selected()`, `label()`, `emit(...)`.
- **`ToggleSwitch`**: `new(label)`, `with_checked(bool)`, `set_checked(bool)`, `toggle() -> bool`, `with_disabled(bool)`, `is_checked()`, `emit(...)`.

## 6. `ShortcutBadge`

Displays a keyboard shortcut next to menu items or toolbar buttons: `ShortcutBadge::new("Ctrl+S")`, `.with_shortcut(...)`, `.shortcut()`, `.emit(...)`.

## Complete Compiling Example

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

Next: [Inputs & Forms](/en/components/inputs-and-forms/).
