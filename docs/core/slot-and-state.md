<!-- @author kongweiguang -->
# 分页槽表、代际路由与相位防重入状态机

`kpui_types` 与 `kpui_kernel` 构成了 KPUI 零第三方依赖的确定性运行时基座。本节详解四大 64 位句柄的防碰撞与防回绕编码、32 字节纯整型 `Slot` 分页池、16 字节代际路由 `ActionBinding`，以及受 `StoreState` 检查点回滚与 `PhaseGuard` 守护的多域事务状态机。

::: info 实现状态说明
- **M1 + M2 已实现**（兼容基线 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`）：`SlotPagePool`、`ScopePayloadBank`、`PhaseGuard`、显式 `StoreState` 检查点/回滚、`AppRuntime` 与五阶段布局已进入共享运行时。
- **M2 已实现**：`DirectWrite` / `PinnedPortable` 共用 `Arc<ParagraphLayout>`，Win32 + DirectComposition 宿主、D3D11 AOT `.cso` 后端及 `WP-29a` `kernel_scalar` 参考光栅器。
- **WP-07a 已实现**：`TestHost` 与 KUI015 Oracle 1；`WP-15` 已加入 `hello_counter` / `stress_10k_240hz` 和 PE、堆、零分配及延迟门禁。
- **后续仍规划**：`WP-07b` 三预言机完整校验；M3 的 `TextSession` IME 与 B+Tree `VirtualIndex`；M5 的 `WP-29b` SIMD CPU 和 WARP 快路径。
:::

## 1. 四重 64 位身份与防 ABA / 防碰撞契约

| 身份类型 | 内部表示（8 Bytes `Copy`） | 核心安全不变量 |
| --- | --- | --- |
| `ScopeId` | 低 32 位 `index` + 高 32 位 `NonZeroU32` 代际 | `0` 为空句柄哨兵（`is_defined()` 仅检非零，真实存活性由所属 `Registry` / Arena 校验）；**代际达到 `u32::MAX` 时永久退役该槽位**（绝不回绕），根除 240Hz 长周期运行下的 ABA 幽灵复活 |
| `NodeId` | 低 32 位 `index` + 高 32 位 `NonZeroU32` 代际 | 存活渲染节点物理句柄；同样在 `u32::MAX` 永久退役并分配新索引，过期访问必在 O(1) 内拦截并报 `KUI010` |
| `RowKey` | `RowKey(NonZeroU64)` | 受检构造 `RowKey::new(u64) -> Option<Self>`，强制非零持久业务主键，严禁传入屏幕临时行号 |
| `NodeKey` | 确定性 64-bit FNV-1a / 单射变换 | `const fn from_str` 支持编译期构造；`NodeKey::from_row(row: RowKey)` 采用**无损带标签单射置换**，彻底消除早期异或折叠零值导致的双键碰撞，并与语义命名键严格分域 |

## 2. 32 字节纯整型 `Slot` 与 `SlotPagePool` 分级分配

`Slot` 严格固定为 **32 Bytes**（半条 64B CPU 缓存行），零浮点数（避开 `NaN != NaN` 与 `-0.0`）、零堆指针、零未初始化对齐填充字节：

```rust ignore
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Slot {
    pub key: NodeKey,          // 8 B: 父局部兄弟稳定键
    pub style: StyleId,        // 4 B: Tier-1 StyleTable 享元句柄
    pub payload: u32,          // 4 B: ScopePayloadBank 局部载荷索引
    pub first_child: u32,      // 4 B: 块内首个子节点下标 (u32::MAX 为空)
    pub next_sibling: u32,     // 4 B: 块内下一兄弟下标 (u32::MAX 为空)
    pub binding: u32,          // 4 B: 块内绑定描述符表下标
    pub kind: u16,             // 2 B: SlotKind 节点类别
    pub flags: u16,            // 2 B: 位标志
}
const _: () = assert!(core::mem::size_of::<Slot>() == 32);
```

### `SlotPagePool` 常规页与大块连续分配协议

内核内部通过私有块描述符管理连续切片，消灭跨 `Scope` 节点增删时的数组平移：

| 作用域请求槽位数 | 物理分配策略 | 性能与门禁行为 |
| --- | --- | --- |
| `0` | 空块哨兵 | `0 B` 分配 |
| `1..=256` | `64 KiB` 常规页（2,048 槽/页）幂次大小类空闲链 | 稳态 O(1) 复用，0 `malloc/free` |
| `257..=2,048` | `64 KiB` 页内大档连续区间 | 若单次局部交互重发 `> 512` 槽，发射 `KUI013` 粒度告警 |
| `2,049..=65,535` | 独立池化连续大块分配（支持最高 4,096 节点的插件面板等合法大块） | 保持连续切片 L1 扫描优势，设置高水位回收上限 |
| `> 65,535` | 受检结构化拒绝（`KUI017`） | 原子回滚候选块，保留上一帧完好快照 |

双缓冲提交期间，`SlotWriter` 在新暂存块与新 `ScopePayloadBank` 页上写入；一旦发生未闭合容器（`KUI016`）、重复兄弟键（`KUI001`）或容量耗尽（`KUI017`），暂存槽块、动态字符串、新建子组件与订阅边**整体原子回滚**。

## 3. 16 字节无闭包代际路由：`ActionBinding { route: RouteId, payload: u64 }`

如果事件绑定仅保存 `(ActionId, u32 owner_generation)` 而缺少目标实例索引与所属 `Registry` 校验，两个恰好处于同一代际号的不同组件或不同注册表实例可能发生跨实例误投递。KPUI 在保持 **16 Bytes** 紧凑尺寸的前提下引入具有独立槽位代际的 64 位路由句柄 `RouteId`（配合受检编解码 `ActionPayload::encode` / `decode`）：

```rust ignore
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct RouteId(u64); // 32-bit route_index + 32-bit independent NonZero generation

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ActionBinding {
    pub route: RouteId,  // 8 B: 指向内核 RouteArena 的唯一独立代际路由句柄
    pub payload: u64,    // 8 B: 内联 64 位动作载荷 (ActionPayload::encode / checked decode)
}
const _: () = assert!(core::mem::size_of::<ActionBinding>() == 16);
```

- `RouteArena` 集中持有所属 `Registry` 身份、目标 `ScopeId` 或 `DomainId`、强类型解码器 `fn(P) -> M` 与宿主生命周期，路由槽位自身维护独立递增代际（直至 `u32::MAX` 永久退役）。当所属组件卸载时，其关联的所有 `RouteId` 立即失效，任何延迟点击或异步队列事件在派发入口处被 O(1) 拦截并记录 `KUI010`。
- 同理，16 字节表现层信号直通绑定 `PropBinding` 也由所属绑定组校验信号源代际与存活节点代际，并通过统一的 `DirtyFlags` 格触发精确的空间、语义或合成层失效。

## 4. `StoreState` 检查点回滚、`ComponentDriver` 完整契约与 `PhaseGuard`

```mermaid
flowchart LR
    Input["Dispatch: 校验 Registry/RouteId 代际并解码 Msg"] --> Reduce["Reduce: StoreState 检查点 / 可逆日志修改"]
    Reduce -->|发生 ReduceError 或挂载失败| Abort["StoreState::rollback 原子恢复全部状态并丢弃 Effect"]
    Reduce -->|成功| Commit["Commit: 原子发布不可变读投影 & 推进 Domain Revision"]
    Commit --> Sub["按 (DomainId, TopicId) 标脏 (未声明则失效该域全部订阅者)"]
    Sub --> Pipe["Emit -> Layout -> PaintAndSemantics -> Effects"]
```

1. **`StoreState` 显式快照与原子回滚契约（根除任意可变 `&mut S` 无法回滚漏洞）**：
   - 无约束的任意可变状态 `&mut S` 一旦在归约中途修改字段后返回 `Err(ReduceError)`（或父作用域对账期间 `on_props_changed` 已修改前序兄弟状态、后续兄弟 `mount` 却失败），运行时将无法恢复旧值！
   - 因此所有通过 `Registry::domain` 注册的领域状态以及 `ComponentDriver::State` 必须满足 **`StoreState` 检查点/回滚契约**（常规中小型状态可直接基于 `Clone` 快照，大型编辑器文档采用持久化树根或可逆编辑日志适配器）。事务失败时 `StoreState` 100% 恢复事务前原值并丢弃暂存 `Effect`；同时支撑 `KUI015` 预言机 1 在不重放外部副作用的前提下精确重建组件局部状态。
2. **完整 `ComponentDriver` 七方法强类型契约**：
   - `ComponentDriver` 关联类型冻结为 **`type Props: PartialEq + 'static; type State: StoreState; type Msg: 'static;`**，完整覆盖 `mount`、`on_props_changed`（当 `new_props != old_props` 时增量消化属性变更）、`update`、`emit`、`paint_scene`（可选自定义场景图元）、`ime_cursor_area`（可选同步输入法光标区）与 `unmount`。
3. **带域身份的 `(DomainId, TopicId)` 订阅追踪与保守全域失效**：
   - `ReadCtx` 记录完整的 **`(DomainId, TopicId)`** 二元组（防止两个不同 `Store` 各自使用 `TopicId(7)` 时发生混淆）。
   - 若可变归约器显式调用 `tx.changed(TOPIC_X)`，精准标脏订阅了 `(domain, TOPIC_X)` 与 `(domain, TopicId::ALL)` 的作用域；**若某可变事务未声明任何细粒度主题，内核自动标脏该 `DomainId` 下的全部订阅者（涵盖所有细粒度主题订阅者与 `TopicId::ALL` 订阅者）**，彻底杜绝漏刷陈旧 UI！组件卸载时沿**反向订阅边表**按 `O(deg(scope))` 干净摘除依赖。
4. **私有相位状态机**：运行时唯一调度器私有管理 `Idle` 与 7 个活跃相位（包括 `Commit -> Reduce`、`Commit -> Layout`、`Effects -> Reduce` 等合法受控跳转，外部不可越权调用），并独立追踪原生回调深度。

## 5. `v0.1` 槽位 ABI 与连带载荷差分验证示例（可直接编译执行）

以下代码通过公开 `ACTION_BINDING_BYTES` 常量验证 32 字节 `Slot` 与内部 16 字节 `ActionBinding` ABI，并检查 `StagedChunk::is_identical_to` 对 `ScopePayloadBank` 动态文本内容的连带比对（防止两帧 `Slot` 字节相同而漏刷屏幕）：

```rust
use kpui::kernel::ACTION_BINDING_BYTES;
use kpui::prelude::*;

const KEY_BAR: NodeKey = NodeKey::from_str("status/bar");
const KEY_POS: NodeKey = NodeKey::from_str("status/cursor_pos");

fn emit_status_chunk(line: u32, col: u32) -> Option<kpui::kernel::StagedChunk> {
    let row = RowKey::new(u64::from(line))?;
    let _ = NodeKey::from_row(row);

    let mut ui = SlotWriter::new();
    ui.container(KEY_BAR, StyleId::DEFAULT, |ui| {
        ui.text_fmt(KEY_POS, format_args!("Ln {line}, Col {col}"));
    });
    ui.finish().ok()
}

fn main() {
    assert_eq!(core::mem::size_of::<Slot>(), 32);
    assert_eq!(ACTION_BINDING_BYTES, 16);

    let Some(frame_a) = emit_status_chunk(128, 19) else {
        return;
    };
    let Some(frame_b) = emit_status_chunk(128, 19) else {
        return;
    };
    let Some(frame_c) = emit_status_chunk(129, 19) else {
        return;
    };

    // 两帧的 32B Slot 切片完全一致，但 ScopePayloadBank 动态文本已从 Ln 128 变为 Ln 129
    assert_eq!(frame_a.slots(), frame_c.slots());
    assert!(frame_a.is_identical_to(&frame_b));
    assert!(!frame_a.is_identical_to(&frame_c));
}
```
