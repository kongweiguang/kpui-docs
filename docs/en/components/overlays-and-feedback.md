<!-- @author kongweiguang -->
# Overlays & Feedback

KPUI's overlay and feedback controls—**`Menu`**, **`ModalShell`**, **`CommandPaletteShell`**, and **`Toast`**—keep visibility, wraparound navigation, overlay stack tracking, and notification severity cleanly decoupled from rendering.

## 1. `Menu`

Pairs each item with a `kpui_base::MenuItemBase` behavior record. `move_selection(delta)` uses **modulo-first wraparound** so even `isize::MAX` / `isize::MIN` deltas never overflow.

| Method | Purpose |
| --- | --- |
| `Menu::new(items)` | Creates a closed menu |
| `.set_open(bool)` / `.is_open()` | Toggles visibility while keeping selection |
| `.select(index) -> bool` | Selects a valid item when open |
| `.move_selection(delta: isize)` | Wraps active row safely and returns new index |
| `.selected_index()` / `.emit(...)` | Emits items only when open |

## 2. `ModalShell`

Stores visibility, title, and body cleanly in application state; pair with `kpui_base::FocusTrap` and `OverlayStack` for full modal focus trapping and `Esc` handling.

| Method | Purpose |
| --- | --- |
| `ModalShell::new(title, body)` | Creates a closed modal shell |
| `.open()` / `.close()` / `.is_open()` / `.title()` | Visibility and title accessors |
| `.emit(writer, key, style)` | Emits title and body only when open |

## 3. `CommandPaletteShell`

Owns a private `OverlayStack`, registering and popping its dismissible overlay entry automatically on `open()` / `close()`—ideal for `Ctrl+Shift+P` command palettes.

| Method | Purpose |
| --- | --- |
| `CommandPaletteShell::new()` | Creates a closed empty palette |
| `.open()` / `.close()` / `.is_open()` | Idempotent overlay stack management |
| `.set_query(query)` / `.query()` | Updates query (clears previous selection) |
| `.set_results(results)` | Updates rows (clears out-of-range selection) |
| `.select(index)` / `.selected_result()` | Selects and reads the active command |
| `.emit(writer, key, style)` | Emits query and result rows when open |

## 4. `Toast` & `ToastKind`

Supports `ToastKind::{Info, Success, Warning, Error}` and explicit auto-dismiss budgets (`duration_ms = 0` persists until dismissed).

| Method | Purpose |
| --- | --- |
| `Toast::new(message)` | Creates a persistent dismissible `Info` toast |
| `.with_kind(ToastKind)` | Sets visual severity |
| `.with_duration_ms(u32)` | Sets auto-dismiss timeout |
| `.with_dismissible(bool)` | Controls manual dismissal |
| `.message()` / `.kind()` / `.duration_ms()` / `.is_dismissible()` | Read-only getters |
| `.emit(writer, key, style)` | Emits notification text slot |

## Complete Compiling Example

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

Next: [Splitters, Scrollbars & Icons](/en/components/layout-controls/).
