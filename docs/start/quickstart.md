<!-- @author kongweiguang -->
# 快速开始

几分钟内完成本地环境准备、跑通内置示例，并在你自己的 Rust 项目中搭建一个带样式、渐变阴影、状态与点击事件的原生窗口应用。

## 环境要求

- **Rust**：`1.95+`（Edition `2024`）
- **运行平台**：
  - **原生桌面窗口**：Windows 10 / 11（64 位，`Direct3D 11 + DirectComposition + DirectWrite`）
  - **无头测试与契约校验**：Windows / Linux / macOS 均可运行

## 1. 克隆并运行示例应用

KPUI 工作区里的示例是独立成员包，请统一使用 `-p <包名>` 运行：

```powershell
git clone https://github.com/kpui-rs/kpui.git
cd kpui

# 无头运行计数器示例（全平台可用）
cargo run -p hello_counter

# 在 Windows 上打开真实桌面窗口
cargo run -p hello_counter -- --desktop

# 运行 10,000 节点压力示例
cargo run -p stress_10k_240hz

# 运行全工作区测试
cargo test --workspace
```

## 2. 在你的项目中引入 KPUI

::: info 依赖方式说明
在正式发布到 crates.io 之前（当前 `publish = false`），请使用**精确 Git 提交 `rev`** 或本地兄弟目录 `path` 引入。
:::

### 通过 Git 仓库引入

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

### 通过本地路径引入

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }
```

需要多窗格分屏、虚拟树表或矢量画布时，按需追加 `"dock"`、`"data"`、`"canvas"`；未启用的功能编译开销与体积开销均为 `0`。

## 3. 编写你的第一个应用

下面示例展示了一个现代风格的计数器应用：使用 **`SlotWriterExt` 声明式助手（`column` / `hstack` / `label` / `button`）**、**带 `Elevation` 与圆角的 `StyleTable` 样式**、**强类型 `Route`** 与 **`AppRuntime`**：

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

如果要在 Windows 上弹出真实桌面窗口，只需把 `HeadlessHost::default()` 换成 `kpui::host::windows::WindowsRuntimeHost::new(config)?`，并参考仓库中的 `examples/hello_counter/src/main.rs` 启动主循环。

::: tip 工程约定
KPUI 库与示例代码中严禁使用 `.unwrap()`、`.expect()`、`todo!()`、`dbg!()` 和库内 `println!()`。使用 `?`、`Option` 和 `Result` 可以让 UI 事务在异常情况下干净回滚而不是崩溃。
:::

## 下一步

- [组件总览](/components/kit-controls/)：浏览全部 15 个内置桌面控件与系统光标
- [样式、渐变与阴影主题](/ui/styling-and-themes/)：了解垂直渐变、6 档 `Elevation` 与 VS Code 主题导入
- [多窗口、标题栏与系统集成](/ui/windows-and-platform/)：掌握 `DesktopRuntime` 与自定义无边框窗口
