<!-- @author kongweiguang -->
# 快速开始

几分钟内完成本地环境准备、跑通内置示例，并在你自己的 Rust 项目中搭建一个带状态与点击事件的原生窗口应用。

## 环境要求

- **Rust**：`1.95+`（Edition `2024`）
- **运行平台**：
  - **原生桌面窗口**：Windows 10 / 11（64 位，`Direct3D 11 + DirectComposition + DirectWrite`）
  - **无头测试与契约校验**：Windows / Linux / macOS 均可运行

## 1. 克隆并运行示例应用

KPUI 工作区里的示例是独立成员包，请统一使用 `-p <包名>` 运行：

```powershell
git clone https://github.com/kongweiguang/kpui.git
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
kpui = { git = "https://github.com/kongweiguang/kpui.git", rev = "a9df4193b51f99db0ff44c4c75382b0125d36203", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kongweiguang/kpui.git", rev = "a9df4193b51f99db0ff44c4c75382b0125d36203" }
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

下面这段代码完整展示了一个可交互的计数器应用：**实现 `Application`、注册强类型 `Route`、用 `SlotWriter` 声明界面、通过 `AppRuntime` 驱动状态更新**：

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_VALUE: NodeKey = NodeKey::from_str("counter/value");
const KEY_INCREMENT: NodeKey = NodeKey::from_str("counter/increment");

#[derive(Clone, Debug)]
struct CounterApp;

impl Application for CounterApp {
    type State = ValueState<i64>;
    type Message = i64;
    type Routes = Route<i64>;

    fn initial_state(&self) -> Self::State {
        ValueState(0)
    }

    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        setup.route(identity_delta)
    }

    fn emit(
        &self,
        state: &Self::State,
        route: &Self::Routes,
        _scope: ScopeId,
        writer: &mut SlotWriter,
    ) {
        writer.begin_container(KEY_ROOT, StyleId::DEFAULT);
        writer.text_fmt(KEY_VALUE, format_args!("Count: {}", state.0));
        writer.text_static(KEY_INCREMENT, StyleId::DEFAULT, "Increment");
        writer.on_click(route.bind(1));
        writer.end();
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

fn main() -> Result<(), RuntimeError> {
    let mut runtime = AppRuntime::new(CounterApp, HeadlessHost::default())?;
    runtime.set_palette(ThemeTokens::dark().to_palette());
    let _scope = runtime.create_scope()?;
    runtime.rebuild_frame()?;
    assert_eq!(runtime.state()?.0, 0);
    Ok(())
}
```

如果要在 Windows 上弹出真实桌面窗口，只需把 `HeadlessHost::default()` 换成 `kpui::host::windows::WindowsRuntimeHost::new(config)?`，并调用 `host` 主循环即可（完整写法可直接参考仓库里的 `examples/hello_counter/src/main.rs`）。

::: tip 工程约定
KPUI 库与示例代码中严禁使用 `.unwrap()`、`.expect()`、`todo!()`、`dbg!()` 和库内 `println!()`。使用 `?`、`Option` 和 `Result` 可以让 UI 事务在异常情况下干净回滚而不是崩溃。
:::

## 下一步

- [核心概念](/start/concepts/)：3 分钟读懂稳定键、无闭包路由与单向相位机
- [内置桌面控件](/components/kit-controls/)：直接使用按钮、输入框、菜单、弹窗与提示条
- [AI 编程工作流](/start/ai-workflow/)：配合 `/llms.txt` 与 MCP 让 AI 高效开发界面
