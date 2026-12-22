<!-- @author kongweiguang -->
# Quickstart

## Prerequisites

- Rust `1.95+` (Edition `2024`)
- Windows 10 / 11 for native `Direct3D 11 + DirectComposition` presentation (headless `TestHost` runs on any OS)

## Cargo Dependencies

KPUI ships optional zero-feature sibling widget family crates so unused families add zero compile time and zero binary bytes:

```toml
[dependencies]
kpui = { version = "0.1", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = "0.1"
```

## Minimal Example

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("app/root");

fn main() {
    let config = WindowConfig::new("Hello KPUI", Size::new(Px(800.0), Px(520.0)))
        .with_resizable(true)
        .with_custom_titlebar(true);

    let root = Slot::new(KEY_ROOT, SlotKind::Container, StyleId(0));
    assert_eq!(size_of_val(&root), 32);
    println!("Window '{}' ready", config.title());
}
```
