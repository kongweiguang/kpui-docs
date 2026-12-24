<!-- @author kongweiguang -->
# Splitters, Scrollbars & Icons

This page covers **`Splitter`** and **`Scrollbar`** in `kpui::kit`, plus a transparent breakdown of **icons, system cursors (`CursorIcon`), and asset/image support** in KPUI today.

## 1. `Splitter`

Normalized divider model clamped to `0.0..=1.0`, ignoring `NaN` / `Inf` inputs and backed by `kpui_base::SplitterBase` pointer capture.

| Method | Purpose |
| --- | --- |
| `Splitter::new()` / `Default::default()` | Creates a midpoint splitter (`0.5`) |
| `.with_position(f32)` / `.set_position(f32)` | Sets finite clamped position |
| `.position()` | Reads current normalized position |
| `.pointer_down(window, owner, button, origin)` | Starts capture drag (`Option<CaptureLease>`) |
| `.pointer_move(position)` | Updates drag coordinates |
| `.emit(writer, key, style)` | Emits divider container slot |

## 2. `Scrollbar`

Normalized thumb model decoupled from platform scrolling, clamping `0.0..=1.0` and ignoring non-finite values.

| Method | Purpose |
| --- | --- |
| `Scrollbar::new()` / `Default::default()` | Creates a scrollbar at offset `0.0` |
| `.with_viewport_fraction(f32)` / `.set_viewport_fraction(f32)` | Sets visible thumb fraction |
| `.set_offset(f32)` / `.offset()` | Updates and reads scroll progress |
| `.emit(writer, key, style)` | Emits track container slot |

## 3. Icons, Cursors & Assets (Current Status)

::: info No bundled SVG icon pack in core
To protect the `<= 2.5 MB` binary budget and zero-heavy-dependency core, KPUI does **not** currently bundle an SVG icon enum crate (such as Lucide `IconName`) or generic image decoders. An opt-in asset crate is planned separately.
:::

Here is what is **available right now**:

| Need | Available API | Best fit |
| --- | --- | --- |
| **System mouse cursors** | `kpui::platform::CursorIcon` (12 built-in variants) | Links, text inputs, splitters, resize edges |
| **Icon fonts / glyphs** | `kpui::kit::IconButton::new(icon, label)` | Windows `Segoe Fluent Icons`, Nerd Font codepoints, or symbols with mandatory accessible labels |
| **Row / tree asset handles** | `kpui::types::AssetId` | Attaching custom resource IDs to `kpui_data::FlatTreeEntry` rows |
| **Custom vector icons / shapes** | `kpui::canvas::RetainedCanvas` + `CanvasPath` | Crisp resolution-independent vector graphics |
| **External image / video textures** | `kpui::render::ExternalSurface` (RGBA / NV12) | Validated zero-copy surface imports via `SurfaceLease` |

### All 12 Built-in `CursorIcon` Variants

| Variant | Meaning |
| --- | --- |
| `CursorIcon::Default` | Standard arrow |
| `CursorIcon::Pointer` | Pointing hand (links, buttons) |
| `CursorIcon::Text` | I-beam text cursor |
| `CursorIcon::Grab` / `Grabbing` | Open / closed grab hand |
| `CursorIcon::EwResize` / `NsResize` | Horizontal / vertical resize (splitters) |
| `CursorIcon::NeswResize` / `NwseResize` | Diagonal window resize |
| `CursorIcon::NotAllowed` | Disabled / forbidden action |
| `CursorIcon::Wait` | Busy / waiting |
| `CursorIcon::Hidden` | Hidden cursor |

## Complete Compiling Example

```rust
use kpui::kit::{IconButton, Scrollbar, Splitter};
use kpui::platform::{CursorIcon, PlatformCommand};
use kpui::prelude::*;

fn main() {
    let splitter = Splitter::new().with_position(1.5);
    assert_eq!(splitter.position(), 1.0);

    let mut scrollbar = Scrollbar::new().with_viewport_fraction(f32::NAN);
    scrollbar.set_offset(0.35);
    assert_eq!(scrollbar.viewport_fraction(), 1.0);
    assert_eq!(scrollbar.offset(), 0.35);

    let icon_btn = IconButton::new("\u{E710}", "Add Item");
    assert_eq!(icon_btn.label(), "Add Item");

    let window = WindowId::from_raw((1_u64 << 32) | 1);
    let _resize_cursor = PlatformCommand::SetCursor {
        window,
        cursor: CursorIcon::EwResize,
    };

    let mut writer = SlotWriter::new();
    let style = StyleId::DEFAULT;
    splitter.emit(&mut writer, NodeKey::from_str("lc/splitter"), style);
    scrollbar.emit(&mut writer, NodeKey::from_str("lc/scrollbar"), style);
    icon_btn.emit(&mut writer, NodeKey::from_str("lc/add"), style);
    assert!(writer.finish().is_ok());
}
```

Next: [Headless & Interaction](/en/components/headless-and-interaction/).
