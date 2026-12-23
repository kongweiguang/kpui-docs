<!-- @author kongweiguang -->
# Headless & Interaction

`kpui_base` provides the tricky, style-free interaction primitives shared by `kpui_kit` and your own custom design systems.

## 1. Semantic Atoms

- `ButtonBase`, `CheckboxBase`, `ToggleBase`, `TabBase`, `MenuItemBase`, `SplitterBase`
- Manage `CaptureLease`, `PointerOutcome`, and disabled cancellation uniformly.
- Emit standard `SemanticRole`, `AccessibleMeta`, and `AccessibleStates` wired directly into Windows UIA and `KUI008` lints.

## 2. Focus Navigation & Traps

- **`FocusNavigator`**: moves focus across `FocusGroup` entries by `FocusDirection` and `FocusPolicy` (preventing unreachable controls flagged by `KUI009`).
- **`FocusTrap`**: keeps `Tab` / `Shift+Tab` inside an open modal and restores the previous `FocusTarget` on close.

## 3. Chord Keymaps with IME Safety

Define multi-stroke keybindings (like `Ctrl+K Ctrl+S`) scoped by `KeyContextFlags` (32 framework bits + 32 app bits):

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

> `when_not_composing(...)` ensures `Enter`, `Space`, and `Esc` belong to the active IME candidate window while composing CJK text.

## 4. Overlay Stack, Positioning & Drag-and-Drop

- **`OverlayStack`**: coordinates stacked `Dialog`, `Popover`, and `ContextMenu` layers, `EscapeOutcome`, `OutsidePressOutcome`, and background hit blocking.
- **`AnchoredPositioner`**: flips and clamps popups within available screen bounds using `AnchorCollisionPolicy`.
- **`DragDropCoordinator`**: unifies internal pane drags and `ExternalFileDrop` with explicit cancel/commit outcomes.

Next: [Dock, Data & Canvas](/en/components/dock-data-canvas/).
