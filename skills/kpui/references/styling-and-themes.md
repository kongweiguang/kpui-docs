<!-- @author kongweiguang -->
# Styling & Themes

Contents: `StyleTable` flyweight deduplication, `StyleEntry`, `LayoutStyle`, `PaintStyle`, `Color` & `ColorVal`, `ThemeTokenId` & `Palette`, `VariantSet` & `PaintOverride` precedence, `ResolvedStyle::diff_dirty_flags`, `ThemeTokens`, and `parse_vscode_theme`.

## 1. Flyweight `StyleTable`

`StyleTable` deduplicates canonical style entries so each 32-byte `Slot` stores only a 4-byte `StyleId`. `StyleId::DEFAULT` is pre-populated as entry `0`.

- **Float canonicalization**: Before hashing or deduplicating, floats must be finite (`NaN` / `±Inf` return `StyleError`), and `-0.0` is normalized to `+0.0`.
- **Key methods**: `StyleTable::new()`, `intern(entry) -> Result<StyleId, StyleError>`, `resolve(id, state_mask, &palette) -> Result<ResolvedStyle, StyleError>`.

## 2. `LayoutStyle` & `PaintStyle` Builders

Both structs keep private fields and follow the Seam Builder pattern (`new()` + `with_*` + `C-GETTER`):

- **`DisplayMode`**: `FlexRow` *(default)*, `FlexCol`, `Stack`, `Absolute`, `Overlay`, `Scroll`, `Custom(LayoutAlgoId)`.
- **`Sizing`**: `Fixed(Px)`, `Percent(f32)`, `FitContent` *(default)*, `MinMax { min, max }`, `Grow { weight, min, max }`, `AspectRatio(f32)`.
- **`ScrollGutterPolicy`**: `Reserved` *(default, avoids wrap oscillation)*, `Overlay`, `AutoFirstPass`.
- **`LayoutStyle` builders**: `with_display`, `with_width`, `with_height`, `with_padding(Edges<Px>)`, `with_margin(Edges<Px>)`, `with_gap(Px)`, `with_scroll_gutter`.
- **`PaintStyle` builders**: `with_background(ColorVal)`, `with_foreground(ColorVal)`, `with_border_color(ColorVal)`, `with_border_widths(Edges<Px>)`, `with_corner_radii(Corners<Px>)`, `with_font_size(Px)` *(default `14.0`)*, `with_opacity(f32)` *(default `1.0`)*.

## 3. Semantic Tokens & Live `Palette` Switching

Store `ColorVal::token(token_id)` (or `ColorVal::token_with_alpha(token_id, 0..=255)`) instead of raw RGB literals so switching dark/light themes updates `Palette` slots and triggers only `PAINT | DAMAGE`—skipping `Emit` and `Layout`.

| Token | Slot Index | Owner Constant |
| --- | --- | --- |
| Primary background | `0` | `ThemeTokenId::BACKGROUND` |
| Card / sidebar surface | `1` | `ThemeTokenId::SURFACE` |
| Primary foreground / text | `2` | `ThemeTokenId::FOREGROUND` |
| Brand primary | `3` | `ThemeTokenId::PRIMARY` |
| Default border / divider | `4` | `ThemeTokenId::BORDER` |
| Secondary accent / hover | `5` | `ThemeTokenId::ACCENT` |
| Danger / error | `6` | `ThemeTokenId::DANGER` |
| Muted text / icons | `7` | `ThemeTokens::MUTED_TOKEN` |
| Warning / caution | `8` | `ThemeTokens::WARNING_TOKEN` |
| Selection background | `9` | `ThemeTokens::SELECTION_BACKGROUND_TOKEN` |

`Palette::MAX_SLOTS` is `512` (`ThemeTokenId::MAX_SLOTS`). `Palette::set(token, color)` advances `palette.revision()` only when the value actually changes.

Colors use **premultiplied sRGB** (`Color::from_rgba8_unpremultiplied(r, g, b, a)` converts automatically; `Color::from_rgba8_premul` takes pre-multiplied channels).

## 4. Interaction Variants (`VariantSet` & `PaintOverride`)

Pseudo-class overrides resolve in fixed semantic precedence regardless of insertion order:

`DISABLED (5) > ACTIVE (4) > FOCUS_VISIBLE (3) > SELECTED (2) > HOVER (1) > base (0)`

`PaintOverride` supports `with_background`, `with_foreground`, `with_border_color`, `with_opacity`, `with_border_widths`, and `with_corner_radii`. Calling `prev.diff_dirty_flags(&next)` computes minimal invalidation flags:
- Colors only -> `PAINT | DAMAGE`
- Corner radii -> `PAINT | DAMAGE | SPATIAL`
- Opacity (crossing `0.0` or `1.0` adds `SPATIAL | SEMANTICS`) -> `COMPOSITE | PAINT | DAMAGE`
- Border widths or font size -> `MEASURE | PLACE | SPATIAL | PAINT | DAMAGE | SEMANTICS`

```rust
use kpui::prelude::*;

fn main() -> Result<(), kpui::style::StyleError> {
    let mut table = StyleTable::new();
    let palette = ThemeTokens::dark().to_palette();

    let button_style = StyleEntry::new()
        .with_layout(
            LayoutStyle::new()
                .with_display(DisplayMode::FlexRow)
                .with_padding(Edges::all(Px(8.0)))
                .with_gap(Px(6.0)),
        )
        .with_paint(
            PaintStyle::new()
                .with_background(ColorVal::token(ThemeTokenId::SURFACE))
                .with_foreground(ColorVal::token(ThemeTokenId::FOREGROUND))
                .with_border_color(ColorVal::token(ThemeTokenId::BORDER))
                .with_border_widths(Edges::all(Px(1.0)))
                .with_corner_radii(Corners::all(Px(6.0))),
        )
        .with_variants(
            VariantSet::new()
                .with_rule(
                    StateMask::HOVER,
                    PaintOverride::new().with_background(ColorVal::token(ThemeTokenId::ACCENT)),
                )
                .with_rule(
                    StateMask::DISABLED,
                    PaintOverride::new().with_opacity(0.5),
                ),
        );

    let id = table.intern(button_style.clone())?;
    let same_id = table.intern(button_style)?;
    assert_eq!(id, same_id);

    let base = table.resolve(id, StateMask::NONE, &palette)?;
    let hovered = table.resolve(id, StateMask::HOVER, &palette)?;
    let flags = base.diff_dirty_flags(&hovered);
    assert!(flags.contains(DirtyFlags::PAINT));
    assert!(!flags.contains(DirtyFlags::MEASURE));
    Ok(())
}
```

## 5. `ThemeTokens` & VS Code JSONC Themes

`ThemeTokens::dark()` and `ThemeTokens::light()` provide complete desktop presets with chainable `with_*` builders (`with_background`, `with_surface`, `with_foreground`, `with_primary`, `with_border`, `with_radius_md`, `with_accent`, `with_muted`, `with_warning`, `with_danger`, `with_selection_bg`), `to_palette()`, and `apply_to_palette(&mut palette)?`.

`kpui::kit::parse_vscode_theme(jsonc)` parses `.json` / `.jsonc` themes (comments, trailing commas, syntax scopes) into a `ThemeLoadReport` with structured `warnings()` and `to_palette()`.

```rust
use kpui::kit::parse_vscode_theme;

fn main() {
    let jsonc = r##"{
        // Custom dark theme
        "name": "KPUI Slate",
        "type": "dark",
        "colors": {
            "editor.background": "#0a0b0d",
            "editor.foreground": "#e5e7eb",
            "focusBorder": "#60a5fa",
        },
        "tokenColors": []
    }"##;
    if let Ok(report) = parse_vscode_theme(jsonc) {
        let _palette = report.to_palette();
        assert!(report.warnings().is_empty());
    }
}
```
