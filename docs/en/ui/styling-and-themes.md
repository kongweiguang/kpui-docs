<!-- @author kongweiguang -->
# Styling & Themes

KPUI splits styling into two clean layers for minimal memory overhead and instant theme switching:

- **`kpui_style`**: zero-dependency flyweight `StyleTable`, semantic `Palette`, `ColorVal`, `LayoutStyle`, `PaintStyle`, and `VariantSet`.
- **`kpui_kit`**: ready-to-use `ThemeTokens::dark()` / `light()` and VS Code JSONC theme parsing (`parse_vscode_theme`).

## 1. Flyweight `StyleTable`

Instead of storing full style structs on every node, `StyleTable` deduplicates canonical entries and each `Slot` keeps only a 4-byte `StyleId`:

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

Referencing `ColorVal::token(...)` lets theme switches update `Palette` slots and trigger only `PAINT`—never an unnecessary layout pass.

## 2. Semantic `ThemeTokens`

Customize dark or light themes with chainable `with_*` builders:

```rust
use kpui::prelude::*;

fn main() {
    let custom = ThemeTokens::dark()
        .with_background(Color::from_rgba8_unpremultiplied(10, 11, 13, 255))
        .with_surface(Color::from_rgba8_unpremultiplied(17, 19, 24, 255))
        .with_accent(Color::from_rgba8_unpremultiplied(96, 165, 250, 255))
        .with_radius_md(Px(8.0));

    let palette = custom.to_palette();
    assert_eq!(
        custom.background(),
        Color::from_rgba8_unpremultiplied(10, 11, 13, 255)
    );
    assert!(palette.get(ThemeTokenId::ACCENT).is_some());
}
```

## 3. Interaction Variants (`VariantSet`)

Hover, pressed, disabled, and selected states apply `PaintOverride` entries via `VariantSet` without re-emitting the subtree. `StyleTable::classify_state_transition` computes the minimal `DirtyFlags`.

## 4. Importing VS Code JSONC Themes

`kpui_kit::parse_vscode_theme` parses `.json` / `.jsonc` themes (including comments, trailing commas, and syntax scopes) and returns structured warnings alongside the theme:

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
