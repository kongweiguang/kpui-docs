<!-- @author kongweiguang -->
# Quickstart

Set up your environment, run the built-in examples, and build a styled interactive counter app with `SlotWriterExt`, semantic `Elevation` shadows, and typed `Route` bindings.

## Prerequisites

- **Rust**: `1.95+` (Edition `2024`)
- **Platform**:
  - **Native desktop window**: Windows 10 / 11 (64-bit, `Direct3D 11 + DirectComposition + DirectWrite`)
  - **Headless tests & contract checks**: Windows / Linux / macOS

## 1. Clone and Run the Examples

Examples are standalone workspace member packages—always run them with `-p <name>`:

```powershell
git clone https://github.com/kpui-rs/kpui.git
cd kpui

# Headless counter (all platforms)
cargo run -p hello_counter

# Native desktop window on Windows
cargo run -p hello_counter -- --desktop

# 10,000-node stress fixture
cargo run -p stress_10k_240hz

# Full workspace tests
cargo test --workspace
```

## 2. Add KPUI to Your Project

::: info Pre-release dependency note
While `publish = false` (before crates.io release), depend on a **pinned Git commit `rev`** or local sibling `path`.
:::

### Via Git

```toml
[dependencies]
kpui = { git = "https://github.com/kpui-rs/kpui.git", rev = "3c67aa9208f86394ca66d4d6cd8ca2c0c78e4b45", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kpui-rs/kpui.git", rev = "3c67aa9208f86394ca66d4d6cd8ca2c0c78e4b45" }
```

### Via Local Path

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }
```

Opt into `"dock"`, `"data"`, or `"canvas"` whenever you need split panes, virtual trees/tables, or a retained 2D vector canvas—unselected families add zero compile time and zero binary bytes.

## 3. Build Your First Styled Counter

This example uses **`SlotWriterExt` (`column` / `hstack` / `button`)**, **`StyleTable` with rounded corners & `Elevation::Low`**, typed **`Route`**, and **`AppRuntime`**:

```rust
use kpui::kit::{AlignItems, Elevation, JustifyContent, SlotWriterExt};
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_ROW: NodeKey = NodeKey::from_str("counter/row");
const KEY_VALUE: NodeKey = NodeKey::from_str("counter/value");
const KEY_INC: NodeKey = NodeKey::from_str("counter/increment");

#[derive(Clone, Copy, Debug, Default)]
struct CounterApp;

struct CounterRoutes {
    increment: Route<i64>,
    card_style: StyleId,
    button_style: StyleId,
}

impl Application for CounterApp {
    type State = ValueState<i64>;
    type Message = i64;
    type Routes = CounterRoutes;

    fn initial_state(&self) -> Self::State {
        ValueState(0)
    }

    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        let increment = setup.route(identity_delta)?;
        let card_style = setup
            .intern_style(
                StyleEntry::new()
                    .with_layout(
                        LayoutStyle::new()
                            .with_display(DisplayMode::FlexCol)
                            .with_padding(Edges::all(Px(16.0)))
                            .with_gap(Px(12.0))
                            .with_align_items(AlignItems::Start),
                    )
                    .with_paint(
                        PaintStyle::new()
                            .with_background(ColorVal::token(ThemeTokenId::SURFACE))
                            .with_corner_radii(Corners::all(Px(12.0)))
                            .with_elevation(Elevation::Low),
                    ),
            )
            .unwrap_or(StyleId::DEFAULT);
        let button_style = setup
            .intern_style(
                StyleEntry::new()
                    .with_layout(
                        LayoutStyle::new()
                            .with_padding(Edges::all(Px(10.0)))
                            .with_justify_content(JustifyContent::Center),
                    )
                    .with_paint(
                        PaintStyle::new()
                            .with_background(ColorVal::token(ThemeTokenId::PRIMARY))
                            .with_corner_radii(Corners::all(Px(8.0))),
                    ),
            )
            .unwrap_or(StyleId::DEFAULT);
        Ok(CounterRoutes {
            increment,
            card_style,
            button_style,
        })
    }

    fn emit(
        &self,
        state: &Self::State,
        routes: &Self::Routes,
        _scope: ScopeId,
        writer: &mut SlotWriter,
    ) {
        writer.column(KEY_ROOT, routes.card_style, |ui| {
            ui.text_fmt(KEY_VALUE, format_args!("Count: {}", state.0));
            ui.hstack(KEY_ROW, StyleId::DEFAULT, |ui| {
                ui.button(
                    KEY_INC,
                    routes.button_style,
                    "Increment",
                    routes.increment.bind(1),
                );
            });
        });
    }

    fn reducer() -> Reducer<Self::State, Self::Message> {
        reduce_counter
    }
}

fn identity_delta(delta: i64) -> i64 {
    delta
}

fn reduce_counter(
    state: &mut ValueState<i64>,
    delta: i64,
    tx: &mut Tx,
) -> Result<(), ReduceError> {
    state.0 = state.0.saturating_add(delta);
    tx.changed(TopicId(1));
    Ok(())
}

fn main() -> Result<(), Box<dyn core::error::Error>> {
    let mut runtime = AppRuntime::new(CounterApp, HeadlessHost::default())?;
    runtime.set_palette(ThemeTokens::dark().to_palette());
    let _scope = runtime.create_scope()?;
    runtime.rebuild_frame()?;
    assert_eq!(runtime.state()?.0, 0);
    Ok(())
}
```

To open a native Windows window, replace `HeadlessHost::default()` with `kpui::host::windows::WindowsRuntimeHost::new(config)?`—see `examples/hello_counter/src/main.rs` for the full desktop loop.

::: tip Coding convention
Library and example code avoids `.unwrap()`, `.expect()`, `todo!()`, `dbg!()`, and library-internal `println!()`. Propagate errors with `?`, `Option`, and `Result` so UI transactions roll back cleanly instead of panicking.
:::

## Next Steps

- [Component Catalog](/en/components/kit-controls/): browse all 15 built-in controls and 12 system cursors
- [Styling, Gradients & Themes](/en/ui/styling-and-themes/): vertical gradients, 6-level `Elevation`, and VS Code JSONC themes
- [Multi-Window & Platform](/en/ui/windows-and-platform/): `DesktopRuntime` and custom frameless titlebars
