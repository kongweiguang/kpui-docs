<!-- @author kongweiguang -->
# 变更日志与语义化版本规范

KPUI 严格遵循 Cargo `0.minor.patch` 语义化版本（SemVer）兼容承诺：

- **补丁版本（`0.1.x -> 0.1.y`）**：仅包含向后兼容的缺陷修复、性能优化、文档更新，以及在 `#[non_exhaustive]` 类型或 Seam Builder 上的非破坏性扩展。下游代码无需修改一行即可直接编译通过。
- **次版本（`0.1.x -> 0.2.0`）**：仅在确有必要演进公开契约时发布，并在本页面逐项附带完整的机械化迁移指南。
- **三仓版本钉死纪律**：每当 `kpui` 完成一个基线或里程碑验收时，`kpui-docs`（CI、`llms.txt` 与安装示例）及下游 `kode` 工作台同步钉死同一兼容 Git 提交哈希。

## v0.1.0-alpha（Wave-0 契约冻结基线 Revision v3 — 当前状态）

> **兼容版本锚点**：`compatible_kpui_rev = e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307`。在完成 `M1–M3 / M5` 核心运行时总验收前，工作区默认设置 `publish = false`，下游项目通过锚定 Git 提交（`git = "https://github.com/kongweiguang/kpui.git", rev = "e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307"`）或同级本地 `path` 引入。

### 已确立的核心契约与根因加固（Revision v3）

1. **27 包无环工作区、`kpui_scene::FramePlan` 与 Tier-1 `kpui_style`**：
   - 达成与 `Cargo.toml` 1:1 严格对齐的 **24 个库 Crate + 2 个外部工具（`kpui_bench`, `kpui_mcp`）+ 1 个示例（`hello_counter`）** 无环拓扑；逻辑 `FramePlan` 唯一归属 `kpui_scene` 并由 `kpui_render` 单向消费。
2. **`StoreState` 事务回滚、身份对账与作用域载荷生命周期**：
   - 领域状态与 `ComponentDriver::State` 统一纳入 `StoreState` 检查点回滚契约，完整冻结七钩子 `ComponentDriver`（`mount / on_props_changed / update / emit / paint_scene / ime_cursor_area / unmount`）与 `(DomainId, TopicId)` 域限定订阅追踪；
   - `RowKey(NonZeroU64)` 受检非零构造、父局部 `ReconcileKey`（重复兄弟键原子拒收报 `KUI001`）、`u32::MAX` 永久退役防 ABA、独立代际 `RouteId` 与 `ScopePayloadBank` 连带内容差分。
3. **布局、虚拟化、排版与线性显存租约**：
   - 分段线性断点注水求解器（`[min=40, max=10, free] -> [45, 10, 45]`）、累积 `f64` `ScaleFactor::snap_partition_edges`（`floor(v + 0.5)`，彻底消除 `1.25x` 下十进制 `0.7 + 0.5` 1px 裂缝）与内联目录动态 B+Tree `VirtualIndex`（百万行 `62,512 B` 叶子摘要 + 内联目录 = **`64,544 B (~63.0 KiB)` 完整初始树**、`240` 页覆写池 `255,360 B < 256 KiB`、`257 -> [129, 128]` 均衡尾叶、摘除后 `RowChange::Move`）；
   - `TextBackend: Debug + Send + Sync + 'static`（`supports_background_shaping`）、公开受检构造器 `ParagraphLayout::build_checked`、全链路统一 **`Q6`（`1/64 px`）** 光栅字号与 `TextSession` 中文 IME 选区保护；
   - **禁止 `Clone` 的线性 `ResourceLease`** 与帧准备期逐页即时图集钉住、`CanvasPainter -> Result<(), CanvasError>`、`ExternalSurface -> Result<SurfaceLease, SurfaceError>`。
4. **完整 `SpecChunk` v1 二进制协议、10k 内存对齐与 `rustdoc --test` 门禁**：
   - 冻结 `40B SpecChunkHeader + 32B SpecNodeRecordV1 + 16B SpecActionRecordV1 + UTF-8 字符串池` 精确帧长等式 `40 + node_count * 32 + action_count * 16 + string_bytes == frame.len()`；
   - 统一 10,000 节点框架堆账本为 `1,572,864 B (1.50 MiB)` 结构堆 + `786,432 B (768 KiB)` 默认文本缓存（驻留 + `Arc` 钉住）+ `786,432 B (768 KiB)` 瞬态/页池余量 = **`3,145,728 B (3.00 MiB)`**；
   - 拆分 `WP-29a`（标量参考光栅器）先于 `WP-07b`（三大 `KUI015` 预言机）与 `WP-29b`（SIMD / DIB），同步 `KUI001–KUI025` 严重度，并在双语文档站 CI 中校验全部 32 条路由 HTML 与真实编译运行 `rustdoc --test` 代码块。

## 后续里程碑演进路线图

| 里程碑 | 核心交付范围 | 状态 |
| --- | --- | --- |
| **`Wave-0 / M0` 契约冻结** | 27 包无环拓扑、冻结八大扩展签名与 ABI 记录、静态策略与 `rustdoc --test` 文档门禁 | 当前基线（`v0.1.0-alpha`） |
| **`M1` 内核与事务** | `SlotPagePool`、`ScopePayloadBank`、`ReconcileKey` 对账、`StoreState` 多域事务与 `ComponentDriver` | 实施目标 |
| **`M2` 布局、排版与 D3D11** | 五阶段分段线性布局、`ParagraphLayout` 双后端、Win32+DComp、D3D11 AOT、`WP-29a` 标量参考与 `WP-07b` `TestHost` | 规划目标 |
| **`M3` IME、虚拟化与组件族** | `TextSession` 中文 IME、内联目录 B+Tree `VirtualIndex`、`kpui_base`、`kpui_kit`、三大零 Feature 组件族与 UIA | 规划目标 |
| **`M5` SIMD CPU / WARP / 总验收** | `WP-29b` `64×64` SIMD CPU 后端、WARP 遮挡快路径、`kpui_inspect` / `kpui_mcp`、`WP-15` `stress_10k_240hz` 与 32 页总验收 | 规划目标 |
| **`M4` Kode 工作台** | 在独立仓库 `kongweiguang/kode` 基于公开契约构建超轻量高性能开源编辑器工作台 | 待 `M5` 框架总验收后启动 |
| **`M6` 插件运行时与多平台** | `SpecChunk` v1 跨进程/Wasm 动态插件宿主及 macOS Metal / Linux Wayland 原生后端 | 远期规划 |
