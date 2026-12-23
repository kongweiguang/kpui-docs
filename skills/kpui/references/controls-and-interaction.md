<!-- @author kongweiguang -->
# Controls (`kpui::kit`) & Headless Interaction (`kpui::base`)

Contents: All `kpui::kit` desktop controls, inputs, and overlay shells; `kpui::base` semantic atoms, focus navigation/traps, IME-safe chord keymaps, overlay stack, anchored positioning, and drag-and-drop.

## 1. `kpui::kit` Desktop Controls (feature: `kit`, enabled by default)

Every `kpui::kit` model is monomorphic and emits straight into `SlotWriter` via `.emit(&mut writer, key, style)`.

| Control | Constructor & Key Methods | Notes |
| --- | --- | --- |
| `Button` | `new(label)`, `with_disabled`, `set_disabled`, `pointer_down`, `pointer_up`, `can_activate`, `emit` | Disabling mid-press cancels active `CaptureLease` immediately |
| `IconButton` | `new(icon, label)`, `with_disabled`, `can_activate`, `icon()`, `label()`, `emit` | Separate accessible `label` satisfies `KUI008` |
| `Checkbox` | `new(label)`, `with_checked`, `with_mixed`, `set_checked`, `toggle`, `is_checked`, `is_mixed`, `with_disabled`, `emit` | Preserves checked and indeterminate/mixed states |
| `RadioOption` | `new(label)`, `with_selected`, `with_disabled`, `select`, `is_selected`, `emit` | Mutually exclusive option row |
| `ToggleSwitch` | `new(label)`, `with_checked`, `set_checked`, `toggle`, `is_checked`, `with_disabled`, `emit` | Instant binary toggle |
| `Splitter` | `new()`, `with_position(f32)`, `set_position`, `position()`, `pointer_down`, `pointer_move`, `emit` | Clamps finite values to `0.0..=1.0`, ignores `NaN`/`Inf` |
| `Scrollbar` | `new()`, `with_viewport_fraction(f32)`, `set_offset`, `set_viewport_fraction`, `offset()`, `emit` | Normalized thumb model, ignores non-finite values |
| `ShortcutBadge` | `new(shortcut)`, `with_shortcut`, `shortcut()`, `emit` | Compact display-only key sequence badge |
| `TextInput` | `new(text)`, `with_flags`, `with_sensitive`, `is_sensitive`, `redacted_value()`, `session()`, `session_mut()`, `begin_composition`, `update_composition`, `cancel_composition`, `commit_composition`, `undo`, `emit` | Wraps `TextSession`; `InputFlags::SENSITIVE` emits `"[REDACTED]"` |
| `SearchInput` | `new()`, `query()`, `set_query(&str)?`, `emit` | Cancels active IME preedit before replacing query |
| `DropdownSelect` | `new(Vec<String>)`, `with_selected`, `select(usize) -> bool`, `selected_index()`, `selected_label()`, `options()`, `emit` | Bounds-checked selection index |
| `Menu` | `new(Vec<String>)`, `set_open`, `is_open`, `select`, `move_selection(isize)`, `selected_index()`, `emit` | Modulo-first wraparound navigation |
| `ModalShell` | `new(title, body)`, `open()`, `close()`, `is_open()`, `title()`, `emit` | Visual shell; pair with `OverlayStack` for focus trap & `Esc` |
| `Toast` | `new(msg)`, `with_kind(ToastKind)`, `with_duration_ms(u32)`, `with_dismissible(bool)`, `emit` | `ToastKind::{Info, Success, Warning, Error}`; `duration_ms == 0` persists |
| `CommandPaletteShell` | `new()`, `open()`, `close()`, `is_open()`, `set_query`, `set_results`, `select`, `selected_result()`, `emit` | Owns a private `OverlayStack` entry for `Esc` dismissal |

```rust
use kpui::kit::{
    Button, Checkbox, DropdownSelect, IconButton, InputFlags, SearchInput, ShortcutBadge,
    TextInput, Toast, ToastKind,
};
use kpui::prelude::*;

fn main() -> Result<(), kpui::kernel::EmitError> {
    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;

    let save = Button::new("Save");
    let run = IconButton::new("play", "Run");
    let badge = ShortcutBadge::new("Ctrl+S");
    let check = Checkbox::new("Auto Save").with_checked(true);
    let search = SearchInput::new();
    let mut dropdown = DropdownSelect::new(vec!["Dark".into(), "Light".into()]);
    let _ = dropdown.select(0);
    let password = TextInput::new("secret").with_flags(InputFlags::SENSITIVE);
    assert_eq!(password.redacted_value(), "[REDACTED]");
    let toast = Toast::new("Saved")
        .with_kind(ToastKind::Success)
        .with_duration_ms(2500);

    writer.container(NodeKey::from_str("toolbar"), style, |ui| {
        save.emit(ui, NodeKey::from_str("btn/save"), style);
        run.emit(ui, NodeKey::from_str("btn/run"), style);
        badge.emit(ui, NodeKey::from_str("badge/save"), style);
        check.emit(ui, NodeKey::from_str("chk/autosave"), style);
        search.emit(ui, NodeKey::from_str("input/search"), style);
        dropdown.emit(ui, NodeKey::from_str("select/theme"), style);
        password.emit(ui, NodeKey::from_str("input/password"), style);
        toast.emit(ui, NodeKey::from_str("toast/saved"), style);
    });
    let _chunk = writer.finish()?;
    Ok(())
}
```

## 2. `kpui::base` Headless Interaction Primitives

Use `kpui::base` when building a custom design system with KPUI's capture-safe, accessible, and IME-safe interaction rules:

- **Semantic atoms**: `ButtonBase`, `CheckboxBase` (`CheckboxState::{Unchecked, Checked, Mixed}`), `ToggleBase`, `TabBase`, `MenuItemBase`, `SplitterBase`, `CaptureLease`, `PointerOutcome`, `SemanticRole`, `AccessibleMeta`, `AccessibleStates`.
- **Focus navigation & traps**:
  - `FocusPath::new(scope, steps)` preserves `LocalNodeKey` namespaces across remounts.
  - `FocusTarget { live_node, canonical_path }`, `FocusPolicy::{TabStop, Roving, ProgrammaticOnly}`, `FocusGroup { root, kind: FocusGroupKind::{Toolbar, Tabs, Menu, Tree} }`, `FocusDirection::{Forward, Backward}`.
  - `FocusTrap::new(root)` constrains keyboard cycling and background hit testing; `FocusNavigator` tracks return targets and remount restoration (`KUI009`).
- **Chord keymaps & IME safety**:
  - `KeyContextFlags` splits 64 bits: lower `0..32` framework (`GLOBAL`, `TEXT_INPUT_FOCUSED`, `OVERLAY_OPEN`, `MODAL_TRAPPED`, `IME_COMPOSING`, `LIST_FOCUSED`, `TREE_FOCUSED`, `DOCK_DRAGGING`, `READ_ONLY`), upper `32..64` app bits via `KeyContextFlags::app_bit(slot)`.
  - Always use `KeyContextPredicate::when_not_composing(required)` for shortcuts involving `Enter`, `Space`, `Esc`, or arrows so active CJK IME candidate windows keep ownership.
  - Multi-stroke sequences: `KeyStroke::new(key, modifiers)` -> `KeyChord::new(strokes)` -> `KeyBinding::new(chord, predicate, priority, action)` -> `ChordKeymap` -> `ChordMatchResult`.
- **Overlay stack**: `OverlayStack` manages LIFO `OverlayKind::{ModalDialog, DismissiblePopover, ContextMenu, PassiveTooltip}`.
  - Non-modal: `push(kind, saved_focus) -> bool` (`ModalDialog` must use `push_modal(trap, saved_focus)`).
  - `handle_escape(active_context) -> EscapeOutcome` returns `CancelIme` first when `IME_COMPOSING` is active.
  - `outside_press() -> OutsidePressOutcome` dismisses popovers/menus or returns `BlockedByModal`.
  - `allows_hit_test(&focus_path)` and `blocks_background_hit_testing()` enforce modal isolation.
- **Positioning & drag-and-drop**: `AnchoredPositioner` (`Placement`, `AnchorCollisionPolicy`, `PositionResult`) flips/clamps popups within monitor work areas; `DragDropCoordinator` (`DragKind`, `ExternalFileDrop`, `DragCommit`, `DragCancelReason`) handles internal and OS file drags.

```rust
use kpui::base::{
    EscapeOutcome, FocusPath, FocusTrap, KeyContextFlags, KeyContextPredicate, OverlayKind,
    OverlayStack,
};
use kpui::prelude::*;

fn main() {
    let shortcut = KeyContextPredicate::when_not_composing(KeyContextFlags::TEXT_INPUT_FOCUSED);
    assert!(shortcut.matches(KeyContextFlags::TEXT_INPUT_FOCUSED));
    assert!(!shortcut.matches(
        KeyContextFlags::TEXT_INPUT_FOCUSED.union(KeyContextFlags::IME_COMPOSING)
    ));

    let mut stack = OverlayStack::new();
    let trap = FocusTrap::new(FocusPath::new(ScopeId::INVALID, Vec::new()));
    stack.push_modal(trap, None);
    assert!(stack.blocks_background_hit_testing());

    // Active IME composition takes priority over closing the overlay.
    assert_eq!(
        stack.handle_escape(KeyContextFlags::IME_COMPOSING),
        EscapeOutcome::CancelIme
    );
    assert!(matches!(
        stack.handle_escape(KeyContextFlags::GLOBAL),
        EscapeOutcome::Dismissed {
            kind: OverlayKind::ModalDialog,
            ..
        }
    ));
}
```
