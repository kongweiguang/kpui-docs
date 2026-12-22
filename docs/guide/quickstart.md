<!-- @author kongweiguang -->
# 快速开始

本指南演示如何在本地跑通 `kpui` 工作区示例、如何在新项目中通过 Git 或本地路径引入 `kpui`，以及如何编写**零 `'a` 生命周期、零嵌套泛型、零 `.unwrap` / `.expect`** 的规范 KPUI 代码。

::: info 版本与发布渠道说明（`0.1.0-alpha` 契约基线）
在完成 `M1–M3` 全链路运行时与三大无头等价预言机验收前，`kpui` 工作区默认设置 `publish = false`（尚未发布至 `crates.io`）。请使用下方 **Git 仓库依赖** 或 **同级目录 `path` 依赖** 引入。
:::

## 1. 环境要求与克隆运行

- **Rust 工具链**：`1.95+`（Edition `2024`）
- **操作系统**：Windows 10 / 11（原生 `Direct3D 11 + DirectComposition + DirectWrite` 桌面呈现；纯契约检查与跨平台无头测试可在 Windows / Linux / macOS 执行）

克隆官方仓库并运行内置的独立工作区示例包 `hello_counter`（注意：`hello_counter` 是工作区独立 Member Package，**请始终使用 `-p hello_counter` 运行**）：

```powershell
git clone https://github.com/kongweiguang/kpui.git
cd kpui

# 运行最小单态化窗口与槽位契约示例
cargo run -p hello_counter
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 运行全工作区无头契约单测与基准自检
cargo test --workspace
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --self-test
```

## 2. 在你的项目中引入 `kpui`

### 方式 A：通过 GitHub 仓库引入（推荐独立仓库使用）

```toml
[dependencies]
kpui = { git = "https://github.com/kongweiguang/kpui.git", rev = "e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307", package = "kpui", default-features = false, features = [
    "desktop",
    "gpu",
    "text-native",
    "kit",
] }

[dev-dependencies]
kpui_test = { git = "https://github.com/kongweiguang/kpui.git", rev = "e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307", package = "kpui_test" }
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

## 4. 示例二：`M1–M3` 运行时事务计数器目标范式（架构蓝图）

当 `M1–M2` 运行时调度器合入后，完整交互界面依然保持**纯普通函数、零 `'a` 生命周期、16 字节 `ActionBinding { route: RouteId, payload: u64 }` 事件绑定**：

```rust ignore
// [M1-M3 Engine Implementation Target Blueprint]
use kpui::prelude::*;

const KEY_PANEL: NodeKey = NodeKey::from_str("counter/panel");
const KEY_LABEL: NodeKey = NodeKey::from_str("counter/label");
const KEY_INC_BTN: NodeKey = NodeKey::from_str("counter/inc_btn");
const TOPIC_COUNT: TopicId = TopicId(1);

pub struct CounterStore {
    pub count: i64,
    pub inc_route: Route<i64>,
}

pub enum CounterMsg {
    Add(i64),
}

/// 状态写操作仅在 Phase::Reduce 事务中合法。
pub fn reduce_counter(
    store: &mut CounterStore,
    msg: CounterMsg,
    tx: &mut Tx,
) -> Result<(), ReduceError> {
    match msg {
        CounterMsg::Add(delta) => {
            store.count = store.count.saturating_add(delta);
            tx.changed(TOPIC_COUNT);
        }
    }
    Ok(())
}

/// 发射函数：0 生命周期参数、0 泛型返回树、0 堆分配闭包！
pub fn emit_counter(cx: &ReadCtx, store_id: StoreId<CounterStore>, ui: &mut SlotWriter) {
    let (count, binding) = cx.read_topic(store_id, TOPIC_COUNT, |s| {
        (s.count, s.inc_route.bind(1))
    });

    ui.begin_container(KEY_PANEL, StyleId::DEFAULT);
    ui.text_fmt(KEY_LABEL, format_args!("Count: {count}"));
    ui.begin_container(KEY_INC_BTN, StyleId::DEFAULT);
    ui.on_click(binding);
    ui.text(NodeKey::from_str("counter/inc_text"), "+1");
    ui.end();
    ui.end();
}
```

下一步请阅读 [心智模型：身份对账与相位机](/guide/mental-model) 深入理解 `Slot` 对账与 `DirtyFlags` 传播机制。
