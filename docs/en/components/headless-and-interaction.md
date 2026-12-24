<!-- @author kongweiguang -->
# Headless & Interaction

`kpui_base` ships the tricky, style-free desktop interaction primitives that power **all 15 `kpui_kit` controls** and your own custom design systems.

## 1. Primitive Matrix

| Module | Key types | Problem solved |
| --- | --- | --- |
| **Semantic atoms (`atoms`)** | `ButtonBase`, `CheckboxBase`, `ToggleBase`, `TabBase`, `MenuItemBase`, `SplitterBase` | Capture leases (`CaptureLease`), press/release outcomes, disabled cancellation, `SemanticRole` |
| **Focus (`focus_nav`)** | `FocusNavigator`, `FocusGroup`, `FocusTrap`, `FocusTarget` | Keyboard traversal, modal focus trapping, focus restore on close |
| **Chord keymaps (`keymap`)** | `ChordKeymap`, `KeyStroke`, `KeyChord`, `KeyContextFlags`, `KeyContextPredicate` | Multi-stroke chords (`Ctrl+K Ctrl+S`), 32+32 context flags, IME safety |
| **Overlays (`overlay`)** | `OverlayStack`, `DialogBase`, `PopoverBase`, `ContextMenuBase` | Layer order, `Esc` dismissal, outside clicks, background hit blocking |
| **Positioning (`positioner`)** | `AnchoredPositioner`, `Placement`, `AnchorCollisionPolicy` | Edge flipping and clamping for popups and menus |
| **Drag & drop (`drag_drop`)** | `DragDropCoordinator`, `DragKind`, `ExternalFileDrop` | Unified internal dragging and OS file drops |

## 2. Chord Keymaps with IME Safety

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

## 3. Overlay Stack & `Esc` Dismissal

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

## 4. Modal Focus Trapping

Calling `push_modal(trap, saved_focus)` blocks background hit testing (`blocks_background_hit_testing() == true`) and restores `saved_focus` when dismissed via `Esc`.

Next: [Dock, Data & Canvas](/en/components/dock-data-canvas/).
