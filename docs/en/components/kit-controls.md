<!-- @author kongweiguang -->
# Component Catalog

Your single index to every **built-in desktop control, declarative builder, headless interaction primitive, opt-in widget family, and cursor/icon/asset capability** in KPUI.

## 1. Declarative Builders (`kpui::kit::SlotWriterExt`)

| Helper | Purpose | Guide |
| --- | --- | --- |
| `column` / `hstack` | Scoped vertical / horizontal containers (auto-closed) | [Buttons & Selection](/en/components/buttons-and-selection/) |
| `label` | Styled text leaf | [Views, Events & State](/en/ui/views-and-state/) |
| `button` | Container + label wired to a `BoundAction` | [Buttons & Selection](/en/components/buttons-and-selection/) |

## 2. Built-in `kpui_kit` Controls (15 Controls, Default Feature)

| Category | Controls | Guide |
| --- | --- | --- |
| **Buttons & Selection (6)** | `Button`, `IconButton`, `Checkbox` (tri-state `Mixed`), `RadioOption`, `ToggleSwitch`, `ShortcutBadge` | [Buttons & Selection](/en/components/buttons-and-selection/) |
| **Inputs & Forms (3)** | `TextInput` (IME + undo + redaction), `SearchInput`, `DropdownSelect` | [Inputs & Forms](/en/components/inputs-and-forms/) |
| **Overlays & Feedback (4)** | `Menu` (wraparound nav), `ModalShell`, `CommandPaletteShell`, `Toast` (4 `ToastKind`s) | [Overlays & Feedback](/en/components/overlays-and-feedback/) |
| **Layout Helpers (2)** | `Splitter` (NaN-safe clamped), `Scrollbar` (normalized thumb) | [Splitters, Scrollbars & Icons](/en/components/layout-controls/) |

## 3. Headless Base (`kpui_base`) & Opt-in Families

| Crate / Feature | Capabilities | Guide |
| --- | --- | --- |
| **`kpui_base` (included)** | `ButtonBase` / `CheckboxBase` / `ToggleBase` / `TabBase` / `MenuItemBase` / `SplitterBase`, `FocusNavigator`, `FocusTrap`, `ChordKeymap`, `OverlayStack`, `AnchoredPositioner`, `DragDropCoordinator` | [Headless & Interaction](/en/components/headless-and-interaction/) |
| **`kpui_dock` (`dock`)** | `DockTree` splits, tabs, edge collapse memory, maximize, binary snapshots | [Dock, Data & Canvas](/en/components/dock-data-canvas/) |
| **`kpui_data` (`data`)** | `VirtualTree`, 500k-row `DataTableModel`, frozen columns, sorting, stable selection | [Dock, Data & Canvas](/en/components/dock-data-canvas/) |
| **`kpui_canvas` (`canvas`)** | `RetainedCanvas` 2D vector paths, `CanvasCamera` pan/zoom, hit picking | [Dock, Data & Canvas](/en/components/dock-data-canvas/) |

## 4. Capability Matrix (Icons, Images & Styling)

| Feature | Status | Details |
| --- | --- | --- |
| **System Cursors (12)** | Built in | `kpui::platform::CursorIcon` |
| **Icon Fonts / Glyphs** | Built in | `IconButton::new(icon, label)` with required accessible label |
| **Custom Vector Graphics** | Built in (`canvas`) | `kpui::canvas::RetainedCanvas` + `CanvasPath` |
| **External Textures / Video** | Built in | `kpui::render::ExternalSurface` (validated RGBA / NV12 `SurfaceLease`) |
| **Gradients & 9-slice Shadows** | Built in | `PaintStyle::with_vertical_gradient`, `Elevation` (6 levels) + 256 KiB cache |
| **Bundled SVG Icon Pack** | Planned (opt-in) | Not bundled into core today to keep binaries `<= 2.5 MB` |
| **Code Editor / Terminal** | Separate repo | [kpui-rs/kode](https://github.com/kpui-rs/kode) built on public extensions |

## Quick Composition Example

```rust
use kpui::kit::{Button, DropdownSelect, SearchInput, SlotWriterExt, Toast, ToastKind};
use kpui::prelude::*;

fn main() {
    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;

    let save = Button::new("Save");
    let search = SearchInput::new();
    let select = DropdownSelect::new(vec!["Dark".to_owned(), "Light".to_owned()]).with_selected(0);
    let toast = Toast::new("Ready").with_kind(ToastKind::Info).with_duration_ms(2000);

    writer.column(NodeKey::from_str("catalog/root"), style, |ui| {
        ui.hstack(NodeKey::from_str("catalog/bar"), style, |ui| {
            save.emit(ui, NodeKey::from_str("catalog/save"), style);
            search.emit(ui, NodeKey::from_str("catalog/search"), style);
            select.emit(ui, NodeKey::from_str("catalog/select"), style);
        });
        toast.emit(ui, NodeKey::from_str("catalog/toast"), style);
    });

    assert!(writer.finish().is_ok());
}
```
