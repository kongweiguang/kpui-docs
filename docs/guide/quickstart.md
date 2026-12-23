<!-- @author kongweiguang -->
# 快速开始

本指南演示如何在本地跑通 `kpui` 工作区示例、如何在新项目中通过 Git 或本地路径引入 `kpui`，以及如何编写**零 `'a` 生命周期、零嵌套泛型、零 `.unwrap` / `.expect`** 的规范 KPUI 代码。

::: info 版本与发布渠道说明（`0.1.0-alpha`，M2 兼容基线）
当前兼容基线已包含 `M1 + M2`。在 `WP-07b` 三预言机、`M3` 与 `M5` 后续验收完成前，工作区仍设置 `publish = false`；请使用下方锚定 Git `rev` 或同级 `path` 依赖引入。当前精确兼容提交：`71dfb3415e6b4089062bad8cbf6e2f806b4713c5`。
:::

## 1. 环境要求与克隆运行

- **Rust 工具链**：`1.95+`（Edition `2024`）
- **操作系统**：Windows 10 / 11（原生 `Direct3D 11 + DirectComposition + DirectWrite` 桌面呈现；纯契约检查与跨平台无头测试可在 Windows / Linux / macOS 执行）

克隆官方仓库并运行内置的独立工作区示例包 `hello_counter`（注意：`hello_counter` 是工作区独立 Member Package，**请始终使用 `-p hello_counter` 运行**）：

```powershell
git clone https://github.com/kongweiguang/kpui.git
cd kpui

# 运行无头冒烟示例
cargo run -p hello_counter
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 在 Windows 上启动桌面窗口
cargo run -p hello_counter -- --desktop
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 运行 10k 节点压力示例与实测门禁
cargo run -p stress_10k_240hz
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 运行全工作区无头契约单测与基准自检
cargo test --workspace
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --self-test
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

## 2. 在你的项目中引入 `kpui`

### 方式 A：通过 GitHub 仓库引入（推荐独立仓库使用）

```toml
[dependencies]
kpui = { git = "https://github.com/kongweiguang/kpui.git", rev = "71dfb3415e6b4089062bad8cbf6e2f806b4713c5", package = "kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kongweiguang/kpui.git", rev = "71dfb3415e6b4089062bad8cbf6e2f806b4713c5", package = "kpui_test" }
```

### 方式 B：通过同级本地检出路径引入（多仓联调）

```toml
[dependencies]
kpui = { path = "../kpui/crates/kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }
```

如需分屏停靠树、百万行虚拟表或保留矢量画布，按需在 `features` 中追加 `"dock"`、`"data"`、`"canvas"`；未勾选的组件族编译耗时与体积开销均为 `0`。

## 3. 示例一：当前 `v0.1` 已编译契约基线（可直接编译验证）

以下代码展示了 KPUI 的四大核心静态纪律：**Seam Builder 私有字段配置（`WindowConfig`）**、**受检非零业务行键（`RowKey::new(1)` + `NodeKey::from_row`）**、**享元样式表（`StyleTable::new`）与相位锁（`PhaseGuard::new`）**，以及**全篇零 panic 辅助调用**：

```rust
use kpui::kernel::{Phase, PhaseGuard};
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_LABEL: NodeKey = NodeKey::from_str("counter/label");

fn build_first_row_slot(entity_id: u64, style: StyleId) -> Option<Slot> {
    // RowKey 强制非零：使用 ? 传播空值，严禁在库与示例代码中调用 panic 解包辅助方法
    let row = RowKey::new(entity_id)?;
    let row_key = NodeKey::from_row(row);
    Some(Slot::new(row_key, SlotKind::Container, style))
}

fn main() {
    let config = WindowConfig::new("Hello KPUI", Size::new(Px(800.0), Px(520.0)))
        .with_resizable(true)
        .with_custom_titlebar(true);

    let styles = StyleTable::new();
    let guard = PhaseGuard::new();
    let mut ui = SlotWriter::new();
    ui.container(KEY_ROOT, StyleId::DEFAULT, |ui| {
        ui.text(KEY_LABEL, "Count: 0");
    });

    let Ok(chunk) = ui.finish() else {
        return;
    };
    let Some(first_row) = build_first_row_slot(1, StyleId::DEFAULT) else {
        return;
    };

    assert_eq!(styles.len(), 1);
    assert_eq!(chunk.slots().len(), 2);
    assert_eq!(core::mem::size_of_val(&first_row), 32);
    assert_eq!(guard.current(), Phase::Idle);
    assert!(config.is_resizable() && config.has_custom_titlebar());
}
```

> 注：共享享元样式目录统一由零外部依赖的 Tier-1 `kpui_style`（`kpui::style::StyleTable`）承载，`kpui_kit` 在其之上构建 `ThemeTokens` 与桌面控件。

## 4. 示例二：M1 + M2 已实现的无头事务计数器

下面是当前 `hello_counter` 的可编译核心流程。它使用共享 `AppRuntime`、`ThemeTokens`、强类型 `Route<i64>` 与 `ValueState<i64>`；示例只运行 `HeadlessHost`，不依赖任何 Windows 模块。

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("counter/root");
const KEY_VALUE: NodeKey = NodeKey::from_str("counter/value");
const KEY_INCREMENT: NodeKey = NodeKey::from_str("counter/increment");
const TOPIC_COUNT: TopicId = TopicId(1);

#[derive(Clone, Debug)]
struct CounterApp {
    theme: ThemeTokens,
}

impl CounterApp {
    /// Returns the theme used to seed the shared runtime palette.
    fn theme(&self) -> &ThemeTokens {
        &self.theme
    }
}

impl Application for CounterApp {
    type State = ValueState<i64>;
    type Message = i64;
    type Routes = Route<i64>;

    /// Creates the initial counter state.
    fn initial_state(&self) -> Self::State {
        ValueState(0)
    }

    /// Registers the typed increment route for this application domain.
    fn register(
        &mut self,
        setup: &mut AppSetup<'_, Self::State, Self::Message>,
    ) -> Result<Self::Routes, kpui::kernel::RegisterError> {
        setup.route(identity_delta)
    }

    /// Emits stable slots and binds the increment action without per-row closures.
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

    /// Supplies the monomorphic reducer used by the runtime.
    fn reducer() -> Reducer<Self::State, Self::Message> {
        reduce_counter
    }
}

/// Keeps route payload decoding monomorphic and allocation-free.
fn identity_delta(delta: i64) -> i64 {
    delta
}

/// Applies a count change and declares its narrow topic mutation.
fn reduce_counter(
    state: &mut ValueState<i64>,
    delta: i64,
    transaction: &mut Tx,
) -> Result<(), ReduceError> {
    state.0 = state.0.saturating_add(delta);
    transaction.changed(TOPIC_COUNT);
    Ok(())
}

/// Creates the shared runtime, seeds its theme, and commits the first application scope.
fn make_runtime<H: RuntimeHost>(
    app: CounterApp,
    host: H,
) -> Result<(AppRuntime<CounterApp, H>, ScopeId), RuntimeError> {
    let theme = app.theme().clone();
    let mut runtime = AppRuntime::new(app, host)?;
    runtime.set_palette(theme.to_palette());
    let scope = runtime.create_scope()?;
    runtime.rebuild_frame()?;
    Ok((runtime, scope))
}

fn main() -> Result<(), RuntimeError> {
    let app = CounterApp {
        theme: ThemeTokens::dark(),
    };
    let (mut runtime, root) = make_runtime(app, HeadlessHost::default())?;
    runtime.activate(root, 2)?;
    assert_eq!(runtime.state()?.0, 1);
    Ok(())
}
```

下一步请阅读 [心智模型：身份对账与相位机](/guide/mental-model) 深入理解 `Slot` 对账与 `DirtyFlags` 传播机制。
