<!-- @author kongweiguang -->
# 心智模型：身份对账、作用域载荷与七阶段相位机

要高效编写或指挥 AI Agent 生成 KPUI 代码，只需建立三个核心心智模型：**持久节点身份与瞬态声明槽的分离**、**作用域载荷池（`ScopePayloadBank`）与连带内容差分**，以及**`Idle` + 七个活跃相位的单向防重入调度器**。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：四重 64 位身份句柄（`ScopeId`, `NodeId`, `NodeKey`, `RowKey(NonZeroU64)`）、32 字节纯整型 `Slot` ABI、`Phase` / `PhaseGuard` 与 `DirtyFlags` 位格。
- **`M1–M2` 引擎实施目标**：父局部对账器（`ReconcileKey`）、`ScopePayloadBank` 生命周期回收、完整事务调度与 `DirtyFlags` 自动传播分类器。
:::

## 1. 为什么持久 `NodeId` 绝不等于瞬态 `Slot`？

许多即时模式或槽表框架将“本帧声明数组的物理下标”直接当作控件身份。一旦在容器头部插入一个徽标或对列表行重新排序，后续所有兄弟节点的下标整体偏移，导致焦点丢失、悬停闪烁、指针捕获断裂以及动画绑定串台。

KPUI 在物理存储上将**声明（Declaration）**与**存活节点身份（Live Node Identity）**彻底解耦：

| 维度 | 瞬态声明 `Slot`（32 Bytes） | 持久身份 `NodeId`（8 Bytes） |
| --- | --- | --- |
| **存储归属** | 当前 `ScopeId` 已提交的 `SlotChunk` 连续页切片 | 内核全局 `NodeArena` 代际槽表 |
| **生命周期** | 每次 `Scope` 重发射时写入新暂存块，提交后原子替换旧块 | 跨帧、跨兄弟重排持续存活；仅在节点被移除或类型不兼容时销毁 |
| **位置语义** | 切片内物理偏移仅代表本帧树遍历顺序，无身份语义 | 低 32 位 `node_index` + 高 32 位非零 `generation` |
| **ABA 防护** | 随所属 `ChunkHandle` 整块归还页池 | 代际达到 `u32::MAX` 时**永久退役该槽位**（绝不回绕复用），过期访问必报 `KUI010` |
| **挂载状态** | 仅存 `NodeKey`、`StyleId`、局部 `payload` 下标与树指针 | 索引 `LayoutBox`、`StateMask`、焦点/指针捕获、`PropBinding` 与驻留场景图元 |

### 四重 64 位正交句柄分工

- **`ScopeId`**：已挂载的独立增量重发射单元（组件或已实现虚拟行），也是局部重刷的最小粒度。
- **`NodeKey`**：编译期确定性 64 位 FNV-1a 逻辑键（`NodeKey::from_str("toolbar/save")`），仅需在**同一父节点下兄弟之间唯一**。
- **`RowKey(NonZeroU64)`**：业务实体持久非零主键（如文件 Inode、日志序号、Git Hunk ID）。通过 `RowKey::new(id)` 受检构造，并以无损单射 `NodeKey::from_row(row)` 派生行节点键，彻底根除排序或前插时的串台与哈希碰撞。
- **`NodeId`**：对账（Reconciliation）完成后分配给存活节点的内核句柄。

## 2. 父局部对账契约：`ReconcileKey { scope, parent, key }`

为什么不能用 `(ScopeId, NodeKey)` 作为作用域全局映射表？因为在同一个组件作用域内，两个不同的工具栏按钮完全可以各自拥有名为 `"icon"` 和 `"label"` 的子节点。若按作用域扁平查表，第二个 `"label"` 会与第一个发生键冲突。

因此，KPUI 对账器严格以**父节点局部命名空间**定界：

```rust ignore
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct ReconcileKey {
    pub scope: ScopeId,
    pub parent: NodeId,
    pub key: NodeKey,
}
```

```mermaid
flowchart LR
    Emit["SlotWriter 暂存新 SlotChunk + ScopePayloadBank"] --> Check["校验括号配平 (KUI016) 与同父兄弟唯一性 (KUI001)"]
    Check -->|校验失败| Rollback["丢弃暂存块，保留上一帧已提交快照"]
    Check -->|校验通过| Match["按 ReconcileKey { scope, parent, key } 匹配旧子节点集"]
    Match --> Prefix["顺序未变：线性前后缀 O(k) 直接复用 NodeId"]
    Match --> Permute["发生重排：临时键表匹配并迁移 LayoutBox / StateMask / Focus"]
    Prefix --> Publish["原子发布 CommittedChunk 并解绑已移除节点"]
    Permute --> Publish
```

### 对账核心不变量

1. **零容忍重复兄弟键**：同一 `(scope, parent)` 下出现重复 `NodeKey` 时，对账器绝不静默“自动加盐”掩盖错误，而是直接拒绝本次候选块、记录双源码位置 `KUI001` 诊断，并回退至上一帧完好快照。
2. **类型兼容检查**：唯有新旧槽位的 `SlotKind`（以及 `SubScope` 对应的 `ComponentDriver` 类型）一致时才复用 `NodeId`；若同一 `NodeKey` 从输入框变成了按钮，内核自动卸载旧节点并分配新代际 `NodeId`。
3. **跨分屏可移植作用域（Portable Mounted Scope）**：普通节点受 `parent` 约束，但 `kpui_dock` 支持在原子事务中将已挂载的 `ScopeId` 从左分屏转移到右分屏而不触发 `unmount/mount`，完整保留编辑器光标与终端会话。

## 3. `ScopePayloadBank` 与连带内容 `ChunkDiff`

`Slot` 严格保持 32 字节纯整型，其 `payload: u32` 只存局部索引。若将高频动态文本（例如 240Hz 刷新的状态栏 `"Ln 128, Col 19"`）塞进全局只增不减的字符串驻留池，每小时会产生数十万条废弃字符串，导致数十 MiB 的慢性内存泄漏。

### 作用域私有载荷池（`ScopePayloadBank`）

每个已提交作用域拥有一套生命周期完全绑定的不可变提交单元：

- **编译期静态字面量**：指向全局静态只读目录；
- **动态格式化短文本、动作记录与子 `ScopeId` 表**：写入当前作用域专属的 `ScopePayloadBank` 连续 UTF-8 字节与描述符页。当该 `ScopeId` 提交下一版块或卸载时，旧载荷页在最后一个消费者释放后立即整页回收复用，稳态内存严格有界。

### 警惕“伪相同跳过”（Backing-Content `ChunkDiff`）

假设状态栏连续两帧发射：

- 上一帧：`slot.payload == 0` -> `ScopePayloadBank[0] = "Ln 128, Col 19"`
- 当前帧：`slot.payload == 0` -> `ScopePayloadBank[0] = "Ln 129, Col 19"`

两帧的 32 字节 `Slot` 二进制完全一致！如果差分器只比较 `&[Slot]` 切片，就会误判为 `identical_skip` 而漏刷屏幕文本。因此 KPUI 的 `ChunkDiff` 强制同时比对 **`Slot` 切片 + `ScopePayloadBank` 规范化载荷内容 + 绑定路由描述符 + 外部资源版本号**。

## 4. `Idle` + 七个活跃相位的单向防重入调度器

运行时由单一调度器私有控制相位迁移（禁止外部随意跳变相位，违者触发 `KUI018`），生命周期由静止态 `Idle` 与 **7 个活跃执行相位**组成：

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Dispatch: 输入 / 定时器 / 异步回执唤醒
    Dispatch --> Reduce: 路由解码为强类型 Msg
    Reduce --> Commit: 校验并提交多 Store 事务与脏主题
    Commit --> Emit: DirtyFlags 含 EMIT
    Commit --> Layout: 无 EMIT 但含 MEASURE / PLACE
    Commit --> PaintAndSemantics: 仅含 PAINT / COMPOSITE / SEMANTICS
    Emit --> Layout: 结构或几何相关样式变更
    Emit --> PaintAndSemantics: 仅纯视觉载荷变更或等价块
    Layout --> PaintAndSemantics: 几何收敛与共享边像素对齐完成
    PaintAndSemantics --> Effects: 提交渲染帧并发布只读平台快照
    Effects --> Reduce: 同步即时消息回环 (上限 4 轮，超限报 KUI012)
    Effects --> Idle: 待处理队列排空，进入 0 唤醒休眠
```

- **相位与回调深度正交跟踪**：在 `Dispatch` 至 `PaintAndSemantics` 期间若收到 Win32 同步重入回调（如 `WM_NCHITTEST`、`WM_IME_REQUEST`），窗口过程仅无锁读取上一帧已发布的不可变快照立即返回，并将输入事件压入 `DeferredPlatformQueue`，彻底杜绝 `RefCell` 双重借用崩溃。

## 5. 统一失效格：`DirtyFlags` Lattice

无论是 `Store` 事务更新、`StyleTable` 调色板切换，还是绕过 `Emit` 的 16B `PropBinding` 动画直通车，所有变更入口都统一汇入同一个单调失效位格 `DirtyFlags(u32)`：

| 标志位 | 触发的最小下游工作 | 典型触发源 |
| --- | --- | --- |
| `DirtyFlags::EMIT` | 重跑目标 `ScopeId` 的 `emit` 与对账 | 订阅的 `TopicId` 变更、组件局部 `State` 更新 |
| `DirtyFlags::MEASURE` | 五阶段布局内在尺寸与折行重算 | 字号/内边距样式变化、折行文本内容变更 |
| `DirtyFlags::PLACE` | 更新局部/世界坐标变换矩阵 | 容器重排、`PropBinding` 平移/旋转更新 |
| `DirtyFlags::SPATIAL` | 更新命中测试索引与遮挡关系 | 节点位移、尺寸变化、变换矩阵更新 |
| `DirtyFlags::SEMANTICS` | 刷新无障碍树、IME 锚点与弹窗附着坐标 | 文本编辑、焦点转移、滚动或平移动画 |
| `DirtyFlags::COMPOSITE` | 重建离屏隔离层计划（如组透明度跨过 `1.0 <-> <1.0`） | 组透明度动画、圆角裁剪遮罩或混合模式切换 |
| `DirtyFlags::PAINT` | 重新生成或修补场景绘制实例 | 背景色/文字色变化、`StateMask` 悬停切换 |
| `DirtyFlags::DAMAGE` | 并入 `old_ink ∪ new_ink` 无重叠物理脏区 | 任何产生可见像素差异的变更 |
| `DirtyFlags::RESOURCE` | 校验图集页代际与 GPU `ResourceLease` 驻留 | 新字形入图集、设备丢失恢复、外部纹理更新 |

```rust
use kpui::kernel::{Phase, PhaseGuard};
use kpui::prelude::*;

const KEY_LIST: NodeKey = NodeKey::from_str("explorer/list");

/// 使用受检的非零业务主键派生稳定行键，零 `.unwrap`、零生命周期传染。
pub fn derive_item_key(entity_id: u64) -> Option<NodeKey> {
    let row = RowKey::new(entity_id)?;
    Some(NodeKey::from_row(row))
}

pub fn check_idle_guard() -> bool {
    let guard = PhaseGuard::new();
    guard.current() == Phase::Idle && !guard.must_defer_platform_callback() && KEY_LIST.0 != 0
}

fn main() {
    assert!(derive_item_key(0).is_none());
    assert!(derive_item_key(42).is_some());
    assert!(check_idle_guard());
}
```

下一步请阅读 [分页槽表与相位防重入状态机](/core/slot-and-state) 深入 `SlotPagePool` 与 `ActionBinding` 路由句柄的二进制编码。
