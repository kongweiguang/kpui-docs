<!-- @author kongweiguang -->
# Text Layout & IME

Text measurement mismatches and broken CJK IME composition are common desktop UI failures. KPUI prevents both with a **single paragraph layout source of truth** and **session-guarded IME editing**.

## 1. Dual Text Backends

| Backend | Intended use | Key property |
| --- | --- | --- |
| **`DirectWrite` (`kpui_text_windows`)** | Windows desktop apps (default) | Native font fallback & ClearType with **0 KB** bundled fonts or ICU dictionaries |
| **`PinnedPortable` (`kpui_text_portable`)** | Headless tests, CI, portable mode | Fixed font manifest & deterministic `Q6` (`1/64 px`) metrics across OSes |

## 2. Single Source of Truth: `Arc<ParagraphLayout>`

Measurement, wrapping, painting, caret hit-testing, selection highlights, IME candidate placement, and `KUI004` clipping checks all share the same immutable **`Arc<ParagraphLayout>`**:

- Eliminates “measured at 120px, wrapped to two lines on paint” bugs.
- Separates **`advance_bounds`** from real **`ink_bounds`** so italic overhangs and CJK punctuation are not clipped incorrectly.
- Stores bidirectional caret affinity maps for accurate cursor movement across mixed Latin, CJK, emoji, and RTL text.

## 3. Rollback-Safe `TextSession` & `TextInput`

`kpui_kit::TextInput` wraps `kpui_text::session::TextSession` to handle complex IME composition safely:

```rust
use kpui::kit::{InputFlags, TextInput};

fn main() {
    let password = TextInput::new("initial-secret")
        .with_flags(InputFlags::SENSITIVE);

    assert!(password.is_sensitive());
    assert!(!password.session().text().is_empty());
}
```

### IME Safety Details

- **Selection restoration on cancel**: Canceling an IME composition after replacing selected text restores the original selection cleanly.
- **Session ID protection**: Every composition carries a monotonic `ImeSessionId`; stale system messages are rejected with `KUI022`.
- **Accurate candidate window placement**: The host reads physical pixel bounds from `ImeTargetSnapshot` across high-DPI and multi-monitor setups.
- **Sensitive redaction**: Fields marked `InputFlags::SENSITIVE` are automatically redacted from diagnostics and `kpui_inspect` / `kpui_mcp` outputs.

Next: [Built-in Controls](/en/components/kit-controls/).
