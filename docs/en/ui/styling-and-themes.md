<!-- @author kongweiguang -->
# Styling, Gradients & Themes

KPUI pairs the zero-dependency **`kpui_style`** layer (flyweight `StyleTable`, live `Palette`, vertical gradients, 6-level semantic `Elevation` shadows, and `VariantSet` overrides) with **`kpui_kit`** (`ThemeTokens` and VS Code JSONC theme loading).

## 1. Flyweight `StyleTable`

Canonical `StyleEntry` definitions are deduplicated inside `StyleTable`; every `Slot` keeps only a 4-byte `StyleId`.

```rust
use kpui::prelude::*;

fn main() -> Result<(), kpui::style::StyleError> {
    let mut styles = StyleTable::new();
    let palette = ThemeTokens::dark().to_palette();

    let surface_bg = ColorVal::token(ThemeTokenId::SURFACE);
    let resolved = surface_bg.resolve(&palette)?;
    assert!(resolved.alpha() > 0);
    assert_eq!(styles.len(), 1); // Includes StyleId::DEFAULT

    let entry = StyleEntry::new();
    let id = styles.intern(entry.clone())?;
    let same_id = styles.intern(entry)?;
    assert_eq!(id, same_id);
    Ok(())
}
```

## 2. `PaintStyle`: Gradients, Borders, Radii & Opacity

| Builder | Argument | Purpose |
| --- | --- | --- |
| `.with_background(color)` | `ColorVal` | Solid fill (sets top and bottom color channels) |
| `.with_vertical_gradient(top, bottom)` | `ColorVal, ColorVal` | Two-stop vertical linear gradient (zero extra shader cost) |
| `.with_foreground(color)` | `ColorVal` | Text / foreground color |
| `.with_border_color(color)` | `ColorVal` | Border color |
| `.with_border_widths(edges)` | `Edges<Px>` | Per-edge border widths |
| `.with_corner_radii(corners)` | `Corners<Px>` | Per-corner radii |
| `.with_font_size(px)` | `Px` | Logical font size (default `14.0`) |
| `.with_opacity(alpha)` | `f32` | Node opacity (`0.0..=1.0`) |
| `.with_elevation(level)` | `Elevation` | Theme-managed semantic shadow depth |

## 3. Semantic Elevation & 9-Slice Shadow Cache (`Elevation` & `ShadowSpec`)

The render layer ships a **256 KiB 9-slice Gaussian shadow mask cache** addressed by six semantic elevation levels:

| Level | Intended surface |
| --- | --- |
| `Elevation::Flat` | No shadow (default) |
| `Elevation::Low` | Buttons and cards |
| `Elevation::Medium` | Panels and dropdown menus |
| `Elevation::High` | Tooltips and transient surfaces |
| `Elevation::Overlay` | Large overlay containers |
| `Elevation::Modal` | Modal dialogs (highest layer) |

```rust
use kpui::kit::Elevation;
use kpui::prelude::*;

fn main() -> Result<(), kpui::style::StyleError> {
    let mut styles = StyleTable::new();
    let card = PaintStyle::new()
        .with_vertical_gradient(
            ColorVal::token(ThemeTokenId::SURFACE),
            ColorVal::token(ThemeTokenId::BACKGROUND),
        )
        .with_border_color(ColorVal::token(ThemeTokenId::BORDER))
        .with_border_widths(Edges::all(Px(1.0)))
        .with_corner_radii(Corners::all(Px(12.0)))
        .with_elevation(Elevation::Medium)
        .with_opacity(0.98);

    let _id = styles.intern(StyleEntry::new().with_paint(card))?;
    Ok(())
}
```

## 4. Semantic `ThemeTokens`

```rust
use kpui::prelude::*;

fn main() {
    let bg = Color::from_rgba8_unpremultiplied(10, 11, 13, 255);
    let custom = ThemeTokens::dark()
        .with_background(bg)
        .with_surface(Color::from_rgba8_unpremultiplied(17, 19, 24, 255))
        .with_accent(Color::from_rgba8_unpremultiplied(96, 165, 250, 255))
        .with_radius_md(Px(8.0));

    let palette = custom.to_palette();
    assert_eq!(custom.background(), bg);
    assert!(palette.get(ThemeTokenId::ACCENT).is_some());
}
```

## 5. Interaction Variants & VS Code JSONC Themes

Apply hover/pressed/disabled/selected overrides with `VariantSet::new().with_rule(mask, paint_override)` without re-emitting subtrees, or load VS Code `.jsonc` themes with `parse_vscode_theme`:

```rust
use kpui::kit::parse_vscode_theme;

fn main() {
    let jsonc = r##"{
        // Demo dark theme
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

Next: [Layout & Virtual Lists](/en/ui/layout-and-lists/).
