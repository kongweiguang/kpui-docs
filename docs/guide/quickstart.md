<!-- @author kongweiguang -->
# 快速开始

本指南带你理解 KPUI 最小应用的工程配置与零生命周期编写方式。

## 环境要求

- Rust `1.95+`（Edition `2024`）
- Windows 10 / 11（首发原生 `Direct3D 11 + DirectComposition + DirectWrite` 后端；跨平台确定性无头测试可在任意 OS 运行）

## 引入依赖

KPUI 采用**按需选配的无 Feature 兄弟组件族**设计，未勾选的组件族编译耗时与二进制体积均为 `0`：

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

若需要多面板停靠、百万行虚拟树/表或 2D 矢量画布，按需追加 `"dock"`、`"data"`、`"canvas"`。

## 最小标准范式：契约构建与纯整型槽位

KPUI 所有跨边界配置均遵循 **Seam Builder 模式**（私有字段 + `with_*` 链式构建 + `is_*` 读取），所有节点身份均使用编译期确定性 `NodeKey`：

```rust
use kpui::prelude::*;

const KEY_ROOT: NodeKey = NodeKey::from_str("app/root");

fn main() {
    let config = WindowConfig::new("Hello KPUI", Size::new(Px(800.0), Px(520.0)))
        .with_resizable(true)
        .with_custom_titlebar(true);

    let root = Slot::new(KEY_ROOT, SlotKind::Container, StyleId(0));
    assert_eq!(core::mem::size_of_val(&root), 32);
    println!("Window '{}' ready", config.title());
}
```

下一步建议阅读 [分页槽表与相位防重入状态机](/core/slot-and-state) 了解完整的 `Store`、`reduce` 与 `SlotWriter` 数据流。
