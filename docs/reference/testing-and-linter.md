<!-- @author kongweiguang -->
# 确定性 `TestHost`、三大等价预言机与 `KUI001–KUI025` 因果诊断

在 AI Coding Agent 主导 UI 开发的时代，靠人工启动窗口肉眼观察或截图喂给多模态模型既昂贵又充满非确定性。KPUI 将视觉几何错误、无障碍缺失、生命周期违规与增量缓存腐烂全部转化为**毫秒级无头单测中的结构化因果诊断（`KUI001–KUI025`）**。

::: info 实现状态说明
- **`v0.1` 已编译契约基线**：`kpui_diagnostics`（`DiagCode` 25 项诊断码及冻结默认严重度、`#[track_caller]` `SourceSite::capture()`、`Diagnostic` 无 `serde` JSON 导出器）与 `kpui_test`（`TestConfig`、`ClockMode`、`Budget` 配置契约）。
- **`M1–M3 / M5` 引擎实施目标**：完整 `TestHost` 确定性调度驱动（`dispatch`, `settle`, `advance_clock_ms`）、`KUI001–KUI025` 自动扫描器、先由 **`WP-29a`** 交付标量参考光栅器再在 **`WP-07b`** 合入三大 `KUI015` 差分等价预言机，以及 `kpui_inspect` + 外部 7 工具 `kpui_mcp` 实时侧车。
:::

## 1. 无头 `TestHost` 三大确定性支柱

1. **手动逻辑时钟（`ClockMode::Manual`）**：时间仅在测试显式调用 `host.advance_clock_ms(16)` 时推进，彻底消灭定时器、和弦按键超时与动画帧竞态。
2. **固定度量便携排版（`TextProfile::PinnedPortable`）**：使用固定测试字体清单与确定性 `Q6`（`1/64 px`）断行/光栅算法，保证 Windows 开发机与 Linux CI 容器跑出比特级一致的段落几何。
3. **同构运行时内核**：`TestHost` 与真实桌面应用共享同一套 `kpui` 事务调度器与对账引擎，仅将底部宿主与渲染后端替换为无头确定性实现。

## 2. `KUI015` 的三大独立正确性预言机（`WP-29a -> WP-07b` 无环验收）

为什么不能“仅从业务 `Store` 重建一个空世界做字节比对”？因为运行中的 UI 还包含组件局部 `ComponentDriver::State`、虚拟列表 `ScrollAnchor`、焦点与指针捕获、`TextSession` 预编辑态以及 16B `PropBinding` 信号值；且两个完全等价的世界在物理分配器上可能分配不同的 `NodeId` 槽号、页号或合批顺序。

因此 KPUI 将 `KUI015` 拆解为**三座相互独立、层层递进的等价预言机**（先由 `WP-29a` 交付 `kernel_scalar` 标量参考光栅器，再由 `WP-07b` 驱动三大预言机，彻底消除验收依赖环）：

```mermaid
flowchart TD
    Live["增量运行多步随机事件后的 Live Runtime"]
    Live --> O1["预言机 1: 逻辑重建等价 (StoreState 快照重建, 抑制外部副作用重放)"]
    Live --> O2["预言机 2: 派生状态重算等价 (清空 Layout/Text/Scene 缓存原地重算)"]
    Live --> O3["预言机 3: 标量参考光栅等价 (对比 WP-29a kernel_scalar 严格画家序输出)"]
    O1 --> Pass["全部一致 -> 增量缓存 100% 零腐烂"]
    O2 --> Pass
    O3 --> Pass
```

| 预言机 | 验证方法 | 精准抓出的深层缺陷 |
| --- | --- | --- |
| **Oracle 1 · 逻辑重建等价** | 基于领域与 `ComponentDriver::State` 的 **`StoreState` 快照契约**捕获完整权威输入（含焦点/捕获、滚动锚点、IME 会话、信号值、逻辑时钟与 DPI），在抑制外部 `Effect` 重放的前提下冷启动重发射并比对规范化逻辑路径、`ScopePayloadBank` 载荷、绑定与语义树 | 漏订 `(DomainId, TopicId)`、`ScopePayloadBank` 伪相同跳过、兄弟重排对账错位 |
| **Oracle 2 · 派生状态重算等价** | 保留存活权威节点与局部态，清空全部派生缓存（`LayoutMemo`/`LayoutStore`、`ParagraphLayout` LRU、`SceneStore`、`BoundsTree`），全量重算并比对几何包围盒（容差 `<= 1e-3 px`）与 `kpui_scene::FramePlan` | `LayoutMemo` 防火墙过度阻断、折行或内联目录 `VirtualIndex` 高度缓存失步 |
| **Oracle 3 · 标量参考光栅等价** | 将经 `BoundsTree` 空间乱序合批与局部脏区裁剪的优化渲染输出，与 **`WP-29a` `kpui_renderer_cpu::kernel_scalar`** 严格画家序参考帧缓冲逐像素比对（`WP-29b` SIMD 与 D3D11 均以此为准绳） | `BoundsTree` 越过 `RenderOp` 屏障错误合批、组透明度漏建隔离层、图集页淘汰后陈旧 UV 采样 |

## 3. 全量 25 项因果诊断码速查表（`KUI001` – `KUI025`）

严重度分级与 `kpui_diagnostics::DiagCode::default_severity` **1:1 严格一致**：
- **`Error`（19 项）**：`KUI001, KUI002, KUI005, KUI008, KUI009, KUI010, KUI011, KUI012, KUI015..=KUI025`
- **`Warning`（4 项）**：`KUI003, KUI004, KUI006, KUI007`
- **`PerfWarning`（2 项）**：`KUI013, KUI014`

### A. 几何、交互、无障碍与增量一致性（`KUI001` – `KUI015`）

| 诊断码 | 级别 | 精确判定规则与豁免边界 |
| --- | --- | --- |
| `KUI001` | `Error` | 同一 `(ScopeId, parent NodeId)` 下出现重复兄弟 `NodeKey`（报告双冲突源码位置并原子回滚候选块） |
| `KUI002` | `Error` | 输入样式、中间求解或最终 `LayoutBox` / 仿射矩阵出现 `NaN`、`Inf`、算术溢出或负尺寸 |
| `KUI003` | `Warning` | 变换后公共坐标系下，子节点超出非滚动父容器有效裁剪框 `> 0.5 px`（豁免 `Scroll` / `Overlay` / 折叠过渡） |
| `KUI004` | `Warning` | 文本 `advance_bounds` 或非预期 `ink_bounds` 被父裁剪框截断（豁免显式 `Ellipsis` 或横向可滚输入区） |
| `KUI005` | `Error` | 未禁用且可见的交互控件，经裁剪与顶层遮挡后的有效可命中面积 `<= 0.0` |
| `KUI006` | `Warning` | 同层活跃兄弟交互热区发生路由歧义重叠（`O(N log N + K)` 扫描线算法并设报告上限，拒绝 `O(N²)`） |
| `KUI007` | `Warning` | 计入 `hit_slop`、裁剪与缩放后，独立可点击控件有效热区小于策略下限（桌面紧凑工作台默认 `20×20 px`） |
| `KUI008` | `Error` | 可获焦或可点击控件计算后的无障碍名称（文本子节点或显式标签关联）或语义角色缺失 |
| `KUI009` | `Error` | 可见未禁用的可获焦控件在键盘巡航环中不可达（兼容漫游焦点 Roving Focus、模态陷阱与虚拟列表） |
| `KUI010` | `Error` | 访问或派发已过期的代际句柄（包含句柄类别、索引、期望代际、实测代际与来源 `RouteId`） |
| `KUI011` | `Error` | 布局求解检测到真实测量依赖环或滚动条反馈未在有界步数内收敛（与分段线性注水求解严格区分） |
| `KUI012` | `Error` | 空闲窗口存在未收敛的内部唤醒源，或单帧同步 `Effects -> Reduce` 回环超过 4 轮 |
| `KUI013` | `PerfWarning` | 局部交互触发单个 `Scope` 重发射 `> 512` 个 `Slot`，或单次局部变更刷脏全窗 `> 50%` 作用域（`>= 16` 挂载作用域时） |
| `KUI014` | `PerfWarning` | 虚拟列表/树单帧探测 `RowSource`、具象化行或测量的数量超过 `3 × (可见行 + Overscan)` 预算 |
| `KUI015` | `Error` | 增量运行时输出与上述三大独立等价预言机中的任一结果不一致（附带首个分歧路径与随机回放种子） |

### B. 运行时事务、资源租约与协议边界（`KUI016` – `KUI025`）

| 诊断码 | 级别 | 精确判定规则 |
| --- | --- | --- |
| `KUI016` | `Error` | `SlotWriter` 容器开闭栈未配平（漏调或多调 `end()`）导致候选块被拒绝回滚 |
| `KUI017` | `Error` | 槽位、`ScopePayloadBank`、树嵌套深度或代际池索引容量耗尽 |
| `KUI018` | `Error` | 非法 `PhaseGuard` 相位跳转，或在受保护相位发生被禁止的重入修改 |
| `KUI019` | `Error` | 跨模块依赖声明缺失或 `Store` / 外部资源 `Revision` 版本号衔接不一致 |
| `KUI020` | `Error` | 字形图集页驻留代际失效未刷新，或非 `Clone` `ResourceLease` 违反账本身份/GPU 提交栅栏生命周期 |
| `KUI021` | `Error` | 违反 `RenderOp` 绘制顺序或跨合成屏障（组透明度/裁剪遮罩/自定义 Pass）非法重排 |
| `KUI022` | `Error` | UTF-8/UTF-16 文本区间越界，或收到过期 `ime_session_id` 的陈旧输入法通知 |
| `KUI023` | `Error` | 虚拟集合摘除后坐标 `RowChange` 增量变更序列非法或源数据版本号断层 |
| `KUI024` | `Error` | 外部插件违反 `SpecChunk` v1 精确帧长（`40 + 32*N + 16*A + S`）、单父树深度 `<= 16` 或 `CapabilityPolicy` |
| `KUI025` | `Error` | 平台窗口宿主或图形渲染后端能力协商失败 / 设备丢失恢复超时 |

## 4. 结构化 `causes` 因果链 JSON 输出与 `v0.1` 编译验证示例

每条诊断通过 `#[track_caller]` 捕获声明位置，并以有界结构化因果数组 `causes` 零 `serde` 导出 RFC 8259 单行 JSON：

```json
{
  "schema_version": 1,
  "code": "KUI004",
  "severity": "warning",
  "frame": 12,
  "revision": 4,
  "node_path": "statusbar/git_branch/label",
  "source": { "file": "src/statusbar.rs", "line": 67, "column": 13 },
  "message": "label ink clipped by 48px",
  "causes": [
    {
      "kind": "fixed_axis_constraint",
      "ancestor_path": "statusbar/git_branch",
      "axis": "width",
      "limit_px": 96,
      "line": 58
    }
  ]
}
```

### `v0.1` 因果诊断与紧凑 JSON 导出示例（可直接编译执行）

```rust
use kpui::diagnostics::{DiagCode, Diagnostic, DiagnosticCause, Severity, SourceSite};
use kpui::prelude::*;

#[track_caller]
pub fn build_clip_diagnostic(limit_px: f32) -> Diagnostic {
    Diagnostic::capture(
        DiagCode::UnintentionalTextClip,
        "statusbar/git_branch/label",
        "label ink clipped by 48px",
    )
    .with_frame(12)
    .with_revision(Revision(4))
    .with_cause(DiagnosticCause::FixedAxisConstraint {
        ancestor_path: String::from("statusbar/git_branch"),
        axis: "width",
        limit_px,
        site: SourceSite::capture(),
    })
}

fn main() {
    assert_eq!(DiagCode::DuplicateSiblingKey.default_severity(), Severity::Error);
    assert_eq!(DiagCode::UnintentionalTextClip.default_severity(), Severity::Warning);
    assert_eq!(DiagCode::ExcessiveScopeRebuild.default_severity(), Severity::PerfWarning);

    let diag = build_clip_diagnostic(96.0);
    let json = diag.to_compact_json();
    let viewport = Size::new(Px(1280.0), Px(800.0));

    assert_eq!(diag.code().as_str(), "KUI004");
    assert_eq!(diag.severity(), Severity::Warning);
    assert!(json.contains("\"code\":\"KUI004\""));
    assert!(json.contains("\"kind\":\"fixed_axis_constraint\""));
    assert!(viewport.width.0 > 0.0 && viewport.height.0 > 0.0);
}
```
