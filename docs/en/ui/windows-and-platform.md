<!-- @author kongweiguang -->
# Multi-Window & Platform

Modern desktop apps rarely stop at a single window—IDEs spawn auxiliary tool windows, editors need custom frameless titlebars, and every desktop app needs reliable UTF-16 clipboard access, cursor switching, and live CJK IME. KPUI unifies these capabilities behind **`DesktopRuntime`** and **`PlatformCommand`**.

## 1. Multi-Window Model: `DesktopRuntime`

`kpui::DesktopRuntime` separates your shared `EngineCore` from individual native windows:

- **`WindowRole::Primary`**: primary window. Under `ExitPolicy::LastPrimaryWindowClosed`, the process exits after the final primary window retires.
- **`WindowRole::Auxiliary`**: supporting windows (tool palettes, previews) that do not keep the process alive alone.
- **`ExitPolicy::ExplicitQuit`**: exit only on explicit shutdown request (ideal for tray utilities).
- **`transfer_scope(...)`**: safely migrates a live `ScopeId` across windows without losing state or sessions.

### Eight-Stage Window Close Protocol (`WindowCloseState`)

To prevent background frames from touching destroyed native handles, every window retires through a strict monotonic lifecycle:

```mermaid
stateDiagram-v2
    [*] --> Alive
    Alive --> CloseRequested: OS or app close request
    CloseRequested --> AwaitingDecision: App decides (e.g. unsaved prompt)
    AwaitingDecision --> Alive: User cancels
    AwaitingDecision --> Closing: Approved
    Closing --> NativeDestroying: Request native destroy
    NativeDestroying --> NativeDestroyed: Native handle released
    NativeDestroyed --> RetiringResources: Retire scopes & GPU resources
    RetiringResources --> Retired: Fully retired
```

## 2. Window Configuration & Custom Titlebars

Configure native windows with `WindowConfig`'s chainable `with_*` builders, including frameless custom titlebars (`with_custom_titlebar(true)`):

```rust
use kpui::prelude::*;

fn main() {
    let config = WindowConfig::new("KPUI Workbench", Size::new(Px(1280.0), Px(720.0)))
        .with_resizable(true)
        .with_custom_titlebar(true);

    let role = WindowRole::Primary;
    let exit_policy = ExitPolicy::LastPrimaryWindowClosed;

    assert!(config.is_resizable());
    assert!(config.has_custom_titlebar());
    assert_eq!(role, WindowRole::Primary);
    assert_eq!(exit_policy, ExitPolicy::LastPrimaryWindowClosed);
}
```

On Windows, `titlebar.rs` handles drag regions, caption buttons, and resize edge `WM_NCHITTEST` without flicker or breaking Aero Snap.

## 3. Platform Commands (`PlatformCommand`)

During the `Effects` phase, the runtime emits typed `PlatformCommand` side effects:

| Command | Payload | Purpose |
| --- | --- | --- |
| `SetTitle` | `window`, `title` | Update window title |
| `SetCursor` | `window`, `cursor: CursorIcon` | Switch between 12 system cursor shapes |
| `SetImeCursorArea` | `window`, `area: Rect<Px>` | Update IME candidate anchor rect |
| `SetImeTarget` | `window`, `snapshot: ImeTargetSnapshot` | Publish full IME target snapshot |
| `SetClipboardText` | `text: String` | Write UTF-16 system clipboard (`CF_UNICODETEXT`) |
| `RequestClipboardText` | `window` | Request clipboard text asynchronously |
| `RequestRedraw` | `window` | Schedule a redraw |

### Example: Cursor & Clipboard Commands

```rust
use kpui::platform::{CursorIcon, PlatformCommand};
use kpui::prelude::*;

fn main() {
    let window = WindowId::from_raw((1_u64 << 32) | 1);
    let set_cursor = PlatformCommand::SetCursor {
        window,
        cursor: CursorIcon::Text,
    };
    let copy = PlatformCommand::SetClipboardText {
        text: "Hello KPUI".to_owned(),
    };

    assert_eq!(set_cursor.window(), Some(window));
    assert_eq!(copy.window(), None);
}
```

## 4. Windows Native Integration Highlights

- **Typed UTF-16 clipboard**: `CF_UNICODETEXT` reads/writes enforce a `16 MiB` limit, terminator validation, and structured `ClipboardError` (`Locked`, `Empty`, `UnsupportedFormat`, `AllocationFailed`, `InvalidUtf16`).
- **Live IMM32 CJK IME**: wired end-to-end for composition start/update/cancel/commit with accurate high-DPI candidate placement.
- **Reverse-order hit routing & wheel input**: routes pointer events from front to back with focus restoration and mouse wheel wiring.
- **Synchronous UIA (`WM_GETOBJECT`)**: exposes live accessibility trees to screen readers and automation tools.

Next: [Component Catalog](/en/components/kit-controls/).
