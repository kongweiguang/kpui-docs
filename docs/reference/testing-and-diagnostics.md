<!-- @author kongweiguang -->
# 无头测试与诊断码

在 KPUI 里，你不需要靠“启动窗口 + 肉眼点一遍”来确认界面有没有坏。**`kpui_test::TestHost`** 把整套交互、布局、排版与状态机搬进毫秒级无头单元测试，并输出精确到源码位置的结构化诊断码（`KUI001–KUI025`）。

## 1. 无头确定性测试的三根支柱

- **手动逻辑时钟（`ClockMode::Manual`）**：定时器、双击判定和动画帧不会随机器快慢抖动，只有显式调用 `host.advance_clock_ms(16)` 时时间才会推进；
- **便携固定度量排版（`TextProfile::PinnedPortable`）**：在 Windows、Linux、macOS 上产生比特级一致的文本换行和几何框；
- **与桌面应用同构内核**：运行的是同一套对账、事务、布局和诊断逻辑，只替换底部宿主和渲染后端。

### 常用 `TestHost` API

| 方法 | 作用 |
| --- | --- |
| `TestHost::new(config, app)` | 创建确定性测试宿主 |
| `host.dispatch(event)` | 派发点击、键盘、滚动等测试事件并返回 `FrameReport` |
| `host.settle(max_steps)` | 持续处理即时效应队列直到稳定（防死循环） |
| `host.advance_clock_ms(ms)` | 手动推进逻辑时钟，触发到期定时器与动画 |
| `host.assert_lints()` | 执行几何溢出、裁切、重叠、可访问性等全量诊断 |
| `host.assert_budget(budget)` | 校验帧时间、分配次数与内存预算 |

### 三项增量等价预言机（`KUI015`）

为了确保各种性能优化不会带来“画面漏刷”或“缓存腐烂”，KPUI 支持三项独立核对：

1. **逻辑重建等价**：丢弃增量缓存，从权威 `StoreState` 不重放外部副作用重新构建，结果必须与增量运行完全一致；
2. **派生状态重算等价**：重新推导布局框、无障碍语义与合成计划，逐项比对差异；
3. **参考光栅像素等价**：以 100% Safe Rust 的标量光栅器 `kernel_scalar` 为基准，核验快路径像素输出一致。

## 2. 诊断码速查表（`KUI001–KUI025`）

| 诊断码 | 默认级别 | 含义与常见修复方向 |
| --- | --- | --- |
| `KUI001` | Error | 同一父节点下兄弟 `NodeKey` 重复（候选块已拒收，检查列表键是否误用固定常量） |
| `KUI002` | Error | 几何或变换出现 `NaN` / `Inf` / 负尺寸 / 溢出 |
| `KUI003` | Warning | 非滚动容器的子元素意外溢出（`> 0.5 px`） |
| `KUI004` | Warning | 文本在未开启省略号或滚动时被意外裁切 |
| `KUI005` | Error | 交互控件经裁剪或遮挡后有效命中面积 `<= 0` |
| `KUI006` | Warning | 两个兄弟交互控件热区重叠，点击归属有歧义 |
| `KUI007` | Warning | 交互热区小于最小可读点击策略（默认 `20×20 px`） |
| `KUI008` | Error | 可交互或可聚焦节点缺少语义角色或无障碍名称 |
| `KUI009` | Error | 可聚焦控件无法通过键盘焦点遍历到达 |
| `KUI010` | Error | 访问或派发命中了已过期的代际句柄（`ScopeId` / `NodeId` / `RouteId`） |
| `KUI011` | Error | 布局依赖环或约束求解不收敛 |
| `KUI012` | Error | 空闲唤醒泄漏或即时效应回环超过 4 轮 |
| `KUI013` | PerfWarning | 局部交互重发射范围过大（`> 512` 槽或超过半窗作用域） |
| `KUI014` | PerfWarning | 虚拟列表探测或测量行数超过 `3 × (visible + overscan)` |
| `KUI015` | Error | 增量运行结果与等价预言机不一致 |
| `KUI016` | Error | `SlotWriter` 的 `begin` / `end` 未配平 |
| `KUI017` | Error | 槽位、载荷页、树深或 Arena 容量超限 |
| `KUI018` | Error | 非法相位跳转或禁止的回调重入 |
| `KUI019` | Error | 缺少依赖声明或 Store / 资源修订号不一致 |
| `KUI020` | Error | GPU / 图集页驻留或 `ResourceLease` 生命周期违规 |
| `KUI021` | Error | `RenderOp` 顺序或合成屏障契约违规 |
| `KUI022` | Error | 非法 UTF-8 / UTF-16 文本范围或过期 `ImeSessionId` |
| `KUI023` | Error | 虚拟索引 `RowChange` 增量序列非法或修订号不连续 |
| `KUI024` | Error | `SpecChunk v1` 插件帧格式、深度/节点上限或权限策略违规 |
| `KUI025` | Error | 平台宿主或渲染后端能力 / 设备恢复失败 |

下一步：[渲染后端与性能基准](/reference/rendering-and-performance/)。
