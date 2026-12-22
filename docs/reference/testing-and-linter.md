<!-- @author kongweiguang -->
# 确定性 TestHost 与因果几何 Linter

在 AI Agent 主导编写的时代，UI 框架必须提供**无需启动真实桌面窗口、无需多模态大模型看截图**就能在几毫秒内精确定位视觉与性能退化的自检基础设施。

## `kpui_test::TestHost` 三大确定性支柱

1. **手动逻辑时钟（`ClockMode::Manual`）**：彻底消除定时器与动画帧竞态；
2. **固定度量排版（`TextProfile::PinnedPortable`）**：跨 Windows 开发机与 Linux CI 容器产出一致几何；
3. **影子世界增量差分断言（`KUI015`）**：随时用当前业务状态在空世界执行一次 `FullRebuild`，逐槽位、逐包围盒比对增量世界，让“漏刷缓存”无处遁形。

## 十五项内置因果诊断码（`KUI001` – `KUI015`）

通过 `SourceSite::capture()`（基于零宏开销的 `#[track_caller]`），每条诊断直接指出声明该节点的 `.rs` 文件行号以及导致问题的父容器约束：

| 诊断码 | 级别 | 拦截的缺陷类型 |
| --- | --- | --- |
| `KUI001` | Error | 同一父容器下出现重复兄弟 `NodeKey` |
| `KUI002` | Error | 出现 `NaN`、`Inf` 或负尺寸非法几何 |
| `KUI003` / `KUI004` | Warning | 非滚动容器越界溢出 / 未开启省略号的文本被父容器意外裁切 |
| `KUI005` / `KUI006` / `KUI007` | Error / Warn | 交互控件有效点击面积为 0 / 兄弟点击热区重叠 / 点击目标尺寸过小 |
| `KUI008` / `KUI009` | Error | 缺失无障碍可读标签 / 可获焦控件无法通过键盘巡航到达 |
| `KUI010` / `KUI011` | Error | 访问已销毁的过期代际句柄 / 布局循环依赖未能收敛 |
| `KUI012` / `KUI013` / `KUI014` | Error / Perf | 空闲窗口残留帧唤醒泄漏 / 单次变更重刷过大 `Scope` / 虚拟列表越界扫描 |
| `KUI015` | Error | 增量更新结果与 `FullRebuild` 全量重建不一致 |
