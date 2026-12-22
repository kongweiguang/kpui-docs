<!-- @author kongweiguang -->
# 分页槽表与相位防重入状态机

`kpui_types` 与 `kpui_kernel` 构成了框架最核心的确定性运行时基座，外部第三方依赖严格为 **0**。

## 四重 64 位正交身份体系

KPUI 将常被混用的四种标识符在类型层面彻底物理隔离：

| 身份类型 | 位结构（8 Bytes `Copy`） | 核心职责 |
| --- | --- | --- |
| `ScopeId` | 32 位槽索引 + 32 位非零代际 | 已挂载的独立增量更新组件实例句柄 |
| `NodeId` | 32 位节点索引 + 32 位非零代际 | 物理存储槽地址；回收后旧句柄访问必报 `KUI010` |
| `NodeKey` | 确定性 64-bit FNV-1a 哈希 | 同一作用域内兄弟节点唯一逻辑键（支持 `const fn` 构造） |
| `RowKey` | 业务模型持久 64 位主键 | 跨越排序、过滤与增删保持不变的数据行身份 |

## 32 字节纯整型 `Slot` 与 `SlotPagePool`

`Slot` 严格固定为 32 字节（半条 CPU 缓存行），**不含任何浮点数、堆指针或未初始化填充字节**，使得帧间 `SlotChunk` 相等比较 100% 确定性且零 `Drop` 开销。所有 `Scope` 的槽块从 `64 KiB` 分级内存页池中切分，子组件增删节点绝不引发父组件或兄弟组件的内存搬移。

## 七阶段单向防重入相位锁（`PhaseGuard`）

运行时严格按单向环流转：

`Idle -> Dispatch -> Reduce -> Commit -> Emit -> Layout -> PaintAndSemantics -> Effects`

状态写操作仅在 `Reduce` 合法；Win32 模态缩放循环或系统输入法在 `Emit / Layout / Paint` 期间触发的同步重入回调一律进入延迟队列，从物理机制上根除了 `RefCell` 双重可变借用崩溃。
