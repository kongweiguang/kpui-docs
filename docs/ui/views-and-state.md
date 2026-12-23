<!-- @author kongweiguang -->
# 视图、事件与状态

这一章介绍构建日常业务界面的三个基本操作：**用 `SlotWriter` 描述视图树**、**用 `Route` 绑定交互事件**，以及**用 `StoreState` / `Tx` 安全更新状态**。

## 1. 用 `SlotWriter` 声明视图

`SlotWriter` 是 KPUI 唯一的视图发射入口。它提供配对的 `begin_container` / `end` 和更不易出错的闭包作用域写法 `container` / `row`：

```rust
use kpui::prelude::*;

const KEY_PANEL: NodeKey = NodeKey::from_str("panel/root");
const KEY_HEADER: NodeKey = NodeKey::from_str("panel/header");
const KEY_LIST: NodeKey = NodeKey::from_str("panel/list");

fn build_panel(items: &[(u64, &str)]) -> Result<kpui::kernel::StagedChunk, kpui::kernel::EmitError> {
    let mut ui = SlotWriter::new();
    ui.container(KEY_PANEL, StyleId::DEFAULT, |ui| {
        ui.text(KEY_HEADER, "Recent Files");
        ui.container(KEY_LIST, StyleId::DEFAULT, |ui| {
            for &(id, name) in items {
                if let Some(row_key) = RowKey::new(id) {
                    ui.row(row_key, StyleId::DEFAULT, |ui| {
                        ui.text(NodeKey::from_str("name"), name);
                    });
                }
            }
        });
    });
    ui.finish()
}

fn main() {
    let items = [(1, "main.rs"), (2, "lib.rs")];
    assert!(build_panel(&items).is_ok());
}
```

### 常见发射技巧

- **静态文案用 `text_static`**：直接引用只读字面量，零拷贝、零格式化开销；
- **动态文案用 `text_fmt`**：写入当前 `Scope` 专属载荷页，下次提交或卸载时自动整页回收，不会造成全局字符串表膨胀；
- **括号不配平会直接被拒收**：如果漏写了 `end()`，`finish()` 返回错误并记录 `KUI016`。

## 2. 强类型事件路由（`Route` & `BoundAction`）

在 `Application::register` 中注册纯函数解码器，得到 `Route<P>`；发射时用 `route.bind(payload)` 生成携带注册表校验信息的 `BoundAction`：

```rust
use kpui::prelude::*;

#[derive(Clone, Debug)]
enum Action {
    Increment(i64),
}

fn reduce_counter(state: &mut ValueState<i64>, msg: Action, tx: &mut Tx) -> Result<(), ReduceError> {
    let Action::Increment(delta) = msg;
    state.0 = state.0.saturating_add(delta);
    tx.changed(TopicId(1));
    Ok(())
}

fn decode_increment(delta: i64) -> Action {
    Action::Increment(delta)
}

fn main() -> Result<(), kpui::kernel::RegisterError> {
    let mut registry = Registry::new();
    let domain = registry.domain(ValueState(0), reduce_counter)?;
    let inc_route = registry.route(domain.mailbox(), decode_increment)?;
    let _bound: BoundAction = inc_route.bind(1);
    Ok(())
}
```

当 `SlotWriter::on_click(bound)` 被调用时，内核会核对 `bound` 是否属于当前注册表，再把它压成紧凑的 **16 字节 `ActionBinding`** 存进槽块中。

## 3. 可回滚状态：`ValueState<T>` 与 `StoreState`

KPUI 的 `reducer` 是事务性的：如果归约中途返回 `Err(ReduceError)`，或者随后的子组件挂载失败，内核需要能把状态 100% 恢复到事务开始前。

- **常规中小型状态**：直接用 `ValueState<T>` 包装实现了 `Clone` 的结构体；
- **大型状态（如百兆级文档缓冲区）**：显式实现 `StoreState`，通过可逆操作日志或持久化树根实现零拷贝快照/回滚。

在 `reducer` 中修改状态后，显式调用 `tx.changed(TopicId(n))` 声明变更主题：

- 订阅了该 `(DomainId, TopicId)` 的界面会精准标脏重绘；
- 如果某个可变事务忘记声明任何细粒度主题，内核会保守地失效**该域下的所有订阅者**，确保界面不会出现漏刷。

## 4. 自定义有状态组件：`ComponentDriver`

当你需要把一段带局部状态、属性更新和卸载清理逻辑的界面封装成独立可复用单元时，可以实现 `ComponentDriver`：

- `Props: PartialEq + 'static`：仅在 `new_props != old_props` 时触发 `on_props_changed`；
- `State: StoreState`：自动纳入事务回滚和无头重建；
- `Msg: 'static`：通过强类型消息驱动 `update`；
- 生命周期钩子涵盖 `mount`、`on_props_changed`、`update`、`emit`、`paint_scene`、`ime_cursor_area` 与 `unmount`。

下一步：[样式与主题系统](/ui/styling-and-themes/)。
