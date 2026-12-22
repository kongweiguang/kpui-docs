<!-- @author kongweiguang -->
# `SpecChunk` v1 插件沙箱与不可绕过宿主校验

现代生产力工作台需要允许社区或团队通过独立子进程（IPC）或 WebAssembly 模块挂载动态侧边栏、云资源面板与自定义诊断视图，同时必须守住两条生命线：**任何第三方插件崩溃、死循环或发送恶意畸形数据，绝不能导致主程序崩溃、内存爆炸或未保存数据丢失；且无需重新编译宿主即可热挂载。**

KPUI 在 `kpui_ext` 中将**字节传输通道（开放契约 `PluginTransport`）**与**安全校验器（宿主强制内建函数 `validate_spec_chunk`）**严格物理分离。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：`kpui_ext` 完整冻结二进制线格式（`40B SpecChunkHeader` + `32B SpecNodeRecordV1` + `16B SpecActionRecordV1` + UTF-8 字符串池）、精确帧长与树拓扑校验器 `validate_spec_chunk`、`CapabilityPolicy` 与 `PluginTransport`。
- **`M6` 引擎实施目标**：独立子进程（Windows Job Object / AppContainer）与 Wasm（Fuel 计费中断）`PluginTransport` 运行时宿主及热重连面板控制器。
:::

## 1. 为什么安全校验绝不是开放 Trait？

在插件架构中，**只有传输层（`PluginTransport`）是对外开放的扩展点**（允许接入本地 Named Pipe、Unix Domain Socket、标准输入输出子进程或 Wasm 共享线性内存环）。

**校验逻辑 `validate_spec_chunk` 100% 由宿主独占且不可替换、不可绕过**：如果允许外部插件自定义校验器，或者在未核验节点与动作记录表时就提前发放已验证凭证，残缺或恶意帧即可穿透信任边界。只有通过 `validate_spec_chunk` 全量核验的完整字节帧，才能铸造出内核唯一认可的不透明凭证 `ValidatedSpecChunk` 并挂载到宿主的受限插件 `ScopeId` 中。

```mermaid
flowchart LR
    Worker["外部插件进程 / Wasm 沙箱"] -->|40B 头 + 32B*N 节点 + 16B*A 动作 + UTF-8 池| Transport["开放契约: PluginTransport"]
    Transport --> Gate["宿主独占不可绕过: validate_spec_chunk"]
    Gate -->|任一闸门违规: 报 KUI024| Fallback["原子拒收 & 保持上一帧完好快照 + 重连提示条"]
    Gate -->|10 道闸门全部通过| Token["不透明凭证: ValidatedSpecChunk"]
    Token --> Mount["宿主受限插件 ScopeId 原子提交"]
```

## 2. `SpecChunk` v1 完整冻结小端序线格式（Header + Node + Action + UTF-8 Pool）

C 语言内存布局 `#[repr(C)]` 并不等同于跨平台 IPC 字节序协议。`SpecChunk` v1 采用**显式小端序（Little-Endian）四段式紧密帧布局**，整帧字节长度必须严格满足等式：

$$\text{frame.len()} = 40 + \text{node\_count} \times 32 + \text{action\_count} \times 16 + \text{string\_bytes}$$

### A. 40 字节帧头 `SpecChunkHeader`（偏移 `0..40`）

| 字节偏移 | 字段名 | 线格式类型 | 字节数 | 协议约束与职责 |
| --- | --- | --- | --- | --- |
| `0..4` | `magic` | `[u8; 4]` | `4 B` | 固定魔数 `b"KPSP"`（`0x4B, 0x50, 0x53, 0x50`） |
| `4..6` | `version` | `u16` (LE) | `2 B` | 协议主版本号，当前固定为 `1` |
| `6..8` | `flags` | `u16` (LE) | `2 B` | 帧模式与能力位（全量快照 vs 基于 `base_revision` 的增量帧，未知高位必须为 `0`） |
| `8..12` | `plugin_generation` | `u32` (LE) | `4 B` | 插件会话代际号，拦截插件重启前的在途幽灵旧包 |
| `12..16` | `node_count` | `u32` (LE) | `4 B` | 节点记录总数，硬上限 **`<= 4,096`** |
| `16..24` | `base_revision` | `u64` (LE) | `8 B` | 本帧所基于的宿主已提交版本号（首次全量挂载为 `0`） |
| `24..32` | `new_revision` | `u64` (LE) | `8 B` | 提交后的新版本号，必须满足 `new_revision > base_revision` |
| `32..36` | `string_bytes` | `u32` (LE) | `4 B` | UTF-8 字符串池总字节数，硬上限 **`<= 262,144`（`256 KiB`）** |
| `36..38` | `action_count` | `u16` (LE) | `2 B` | 声明的动作路由记录数，硬上限 **`<= 1,024`** |
| `38..40` | `reserved` | `u16` (LE) | `2 B` | 保留对齐字段，发送方必须置 `0`，非零直接拒收 |

### B. 32 字节节点记录 `SpecNodeRecordV1`（共 `node_count × 32 B`）

| 记录内偏移 | 字段名 | 线格式类型 | 字节数 | 协议约束与职责 |
| --- | --- | --- | --- | --- |
| `0..8` | `node_key` | `u64` (LE) | `8 B` | 同父兄弟内唯一非零逻辑键（对应 `NodeKey`） |
| `8..12` | `parent_index` | `u32` (LE) | `4 B` | 根节点（索引 `0`）必须为 `u32::MAX`；其余节点 `i > 0` 必须满足 `parent_index < i` |
| `12..16` | `style_token` | `u32` (LE) | `4 B` | 受控插件样式令牌索引 |
| `16..20` | `str_offset` | `u32` (LE) | `4 B` | 在尾部 UTF-8 字符串池中的起始字节偏移（必须落在 UTF-8 标量边界） |
| `20..24` | `str_len` | `u32` (LE) | `4 B` | 文本字节长度（`str_offset + str_len <= string_bytes` 且终点落在标量边界） |
| `24..26` | `action_slot` | `u16` (LE) | `2 B` | 绑定的本帧动作表下标（`u16::MAX` 表示无动作绑定，否则 `< action_count`） |
| `26..28` | `prim_kind` | `u16` (LE) | `2 B` | 受控安全 UI 原语枚举值（容器、文本、按钮、输入框、列表、画布白名单） |
| `28..30` | `width_q2` | `u16` (LE) | `2 B` | `1/4 px`（`Q2`）定点逻辑宽度（或 `u16::MAX` 自动尺寸哨兵，天然杜绝 `NaN/Inf`） |
| `30..32` | `height_q2` | `u16` (LE) | `2 B` | `1/4 px`（`Q2`）定点逻辑高度（或 `u16::MAX` 自动尺寸哨兵） |

### C. 16 字节动作记录 `SpecActionRecordV1`（共 `action_count × 16 B`）与 UTF-8 字符串池

紧随节点表之后存放 `action_count` 条定长 **16 字节 `SpecActionRecordV1`**（编码插件私有命名空间内的动作 ID、所需 `CapabilityPolicy` 权限位与 64 位内联动作载荷/切片索引），最后紧接 `string_bytes` 字节的连续 UTF-8 字符串池。

## 3. 宿主 `validate_spec_chunk` 十道强制防腐闸门

任何违背以下任一规则的数据帧都会在 `< 50 µs` 内被 `validate_spec_chunk` 拦截并转化为 `KUI024` 结构化诊断：

1. **精确帧总长与防溢出算术**：以 `checked_mul / checked_add` 严格核验 **`40 + node_count * 32 + action_count * 16 + string_bytes == frame.len()`**（杜绝只发头部与字符串却漏发节点/动作记录的残缺帧或尾部夹带脏字节）。
2. **魔数、版本与保留位校验**：严格验证 `magic == b"KPSP"`、`version == 1`、未知 `flags == 0` 且 `reserved == 0`。
3. **硬性资源配额**：强制 `node_count <= 4,096`、`action_count <= 1,024`、`string_bytes <= 256 KiB` 以及**宿主递推实算树深度 `<= 16`**。
4. **严格单父有根树拓扑（封杀多父 DAG 指数炸弹）**：根节点 `0` 无父节点，其余每个节点 `i > 0` 满足 `parent_index < i`、唯一父节点且从根 `0` 完全可达。
5. **同父兄弟 `node_key` 唯一性**：在每个父节点内部拒绝重复或零值 `node_key`。
6. **有界 `Q2` 定点几何与原语白名单**：校验 `prim_kind` 落在安全原语白名单内且 `width_q2 / height_q2` 不超出面板尺寸上限。
7. **全池与逐切片 UTF-8 标量边界合法性**：校验整块字符串池为合法 UTF-8，且每个节点的 `(str_offset, str_len)` 起止偏移均不劈裂多字节 UTF-8 字符。
8. **动作槽下标与插件命名空间隔离**：核验 `action_slot == u16::MAX || action_slot < action_count`，所有动作路由严格隔离在 `session.namespace_id()` 内。
9. **`CapabilityPolicy` 细粒度权限白名单**：核验帧头与 `SpecActionRecordV1` 请求的能力位均已获宿主 `CapabilityPolicy` 显式授权。
10. **代际与版本连续性**：核对 `plugin_generation == session.plugin_generation()`、`base_revision == session.committed_revision()` 且 `new_revision > base_revision`。

## 4. 开放契约 `PluginTransport` 与精确帧长编解码验证

```rust ignore
/// 跨进程 IPC / Wasm 字节帧传输开放扩展契约。
pub trait PluginTransport: core::fmt::Debug {
    fn send(&mut self, frame: &[u8]) -> Result<(), TransportError>;

    fn try_receive(
        &mut self,
        output: &mut Vec<u8>,
    ) -> Result<ReceiveStatus, TransportError>;

    fn shutdown(&mut self) -> Result<(), TransportError>;
}

/// 宿主独占、不可绕过的 SpecChunk v1 帧校验入口（唯有全部 10 道闸门通过才铸造 ValidatedSpecChunk）。
pub fn validate_spec_chunk(
    bytes: &[u8],
    session: &PluginSession,
    policy: &CapabilityPolicy,
) -> Result<ValidatedSpecChunk, SpecValidationError>;
```

### 完整 `40B + 32B*N + 16B*A + UTF-8` 精确帧长校验示例（可直接编译执行）

```rust
use kpui::prelude::*;

pub const HEADER_BYTES: usize = 40;
pub const NODE_RECORD_BYTES: usize = 32;
pub const ACTION_RECORD_BYTES: usize = 16;

/// 计算并核验 SpecChunk v1 四段式精确线格式帧总长。
pub fn check_exact_wire_frame_len(
    frame: &[u8],
    expected_base: Revision,
) -> Option<(u32, u16, &str)> {
    if frame.len() < HEADER_BYTES || &frame[0..4] != b"KPSP" {
        return None;
    }
    let version = u16::from_le_bytes([frame[4], frame[5]]);
    let node_count = u32::from_le_bytes([frame[12], frame[13], frame[14], frame[15]]);
    let base_rev = Revision(u64::from_le_bytes([
        frame[16], frame[17], frame[18], frame[19], frame[20], frame[21], frame[22], frame[23],
    ]));
    let new_rev = Revision(u64::from_le_bytes([
        frame[24], frame[25], frame[26], frame[27], frame[28], frame[29], frame[30], frame[31],
    ]));
    let string_bytes = u32::from_le_bytes([frame[32], frame[33], frame[34], frame[35]]);
    let action_count = u16::from_le_bytes([frame[36], frame[37]]);
    let reserved = u16::from_le_bytes([frame[38], frame[39]]);

    if version != 1 || reserved != 0 || base_rev != expected_base || new_rev <= base_rev {
        return None;
    }

    let nodes_len = (node_count as usize).checked_mul(NODE_RECORD_BYTES)?;
    let actions_len = usize::from(action_count).checked_mul(ACTION_RECORD_BYTES)?;
    let pool_start = HEADER_BYTES.checked_add(nodes_len)?.checked_add(actions_len)?;
    let exact_total = pool_start.checked_add(string_bytes as usize)?;

    if frame.len() != exact_total {
        return None;
    }
    let pool = core::str::from_utf8(&frame[pool_start..exact_total]).ok()?;
    Some((node_count, action_count, pool))
}

fn main() {
    let root_key = NodeKey::from_str("plugin/root");
    let mut valid_frame = Vec::with_capacity(40 + 32 + 16 + 5);
    valid_frame.extend_from_slice(b"KPSP");
    valid_frame.extend_from_slice(&1_u16.to_le_bytes()); // version = 1
    valid_frame.extend_from_slice(&1_u16.to_le_bytes()); // flags = FULL_SNAPSHOT
    valid_frame.extend_from_slice(&1_u32.to_le_bytes()); // plugin_generation = 1
    valid_frame.extend_from_slice(&1_u32.to_le_bytes()); // node_count = 1
    valid_frame.extend_from_slice(&Revision::ZERO.0.to_le_bytes());
    valid_frame.extend_from_slice(&Revision::INITIAL.0.to_le_bytes());
    valid_frame.extend_from_slice(&5_u32.to_le_bytes()); // string_bytes = 5 ("hello")
    valid_frame.extend_from_slice(&1_u16.to_le_bytes()); // action_count = 1
    valid_frame.extend_from_slice(&0_u16.to_le_bytes()); // reserved = 0

    // 1 条 32B SpecNodeRecordV1 (node_key, parent_index, style_token, str_offset, str_len, action_slot, prim_kind, width_q2, height_q2)
    valid_frame.extend_from_slice(&root_key.0.to_le_bytes());
    valid_frame.extend_from_slice(&u32::MAX.to_le_bytes());
    valid_frame.extend_from_slice(&StyleId::DEFAULT.0.to_le_bytes());
    valid_frame.extend_from_slice(&0_u32.to_le_bytes());
    valid_frame.extend_from_slice(&5_u32.to_le_bytes());
    valid_frame.extend_from_slice(&0_u16.to_le_bytes());
    valid_frame.extend_from_slice(&0_u16.to_le_bytes());
    valid_frame.extend_from_slice(&480_u16.to_le_bytes());
    valid_frame.extend_from_slice(&128_u16.to_le_bytes());

    // 1 条 16B SpecActionRecordV1 + 5B UTF-8 字符串池
    valid_frame.extend_from_slice(&[0_u8; ACTION_RECORD_BYTES]);
    valid_frame.extend_from_slice(b"hello");

    assert_eq!(valid_frame.len(), 93);
    assert_eq!(
        check_exact_wire_frame_len(&valid_frame, Revision::ZERO),
        Some((1, 1, "hello"))
    );

    // 缺少 32B 节点记录与 16B 动作记录的残缺帧必须被严格拒收
    assert!(check_exact_wire_frame_len(&valid_frame[..45], Revision::ZERO).is_none());
}
```

当外部插件子进程意外退出、心跳超时或发出非法帧时，宿主不会清空面板导致界面闪烁，而是**保留最后一次通过校验的完好快照（Last-Good Frame）**，在面板顶部叠加非阻塞的“插件已隔离断开 · 点击重启”状态条，并在重启后递增 `plugin_generation` 干净恢复。
