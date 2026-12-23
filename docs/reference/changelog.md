<!-- @author kongweiguang -->
# 变更日志与语义化版本规范

KPUI 严格遵循 Cargo `0.minor.patch` 语义化版本（SemVer）兼容承诺：

- **补丁版本（`0.1.x -> 0.1.y`）**：仅包含向后兼容的缺陷修复、性能优化、文档更新，以及在 `#[non_exhaustive]` 类型或 Seam Builder 上的非破坏性扩展。下游代码无需修改一行即可直接编译通过。
- **次版本（`0.1.x -> 0.2.0`）**：仅在确有必要演进公开契约时发布，并在本页面逐项附带完整的机械化迁移指南。
- **三仓版本钉死纪律**：每当 `kpui` 完成一个基线或里程碑验收时，`kpui-docs`（CI、`llms.txt` 与安装示例）及下游 `kode` 工作台同步钉死同一兼容 Git 提交哈希。

## v0.1.0-alpha — M2 / WP-15 Baseline (Active, Revision `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`)

> **Compatible revision**: `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`. M1 and M2 are implemented. Full three-oracle `WP-07b`, M3, M5, M4, and M6 remain planned in their specified order.

### Wave 1–7 Delivery Summary

| Waves | Delivered baseline |
| --- | --- |
| 1–2 | Core types, shared styles, benchmark policy tooling, and the M1 slot/state foundations (`SlotPagePool`, `ScopePayloadBank`, `StoreState`, `PhaseGuard`). |
| 3–4 | Parent-local runtime reconciliation, five-pass layout, `DirectWrite` / `PinnedPortable` `Arc<ParagraphLayout>`, and `WP-07a` `TestHost` with Oracle 1. |
| 5–6 | Win32 + DirectComposition host, D3D11 AOT `.cso` backend, and `WP-29a` `kernel_scalar` reference rasterizer. |
| 7 | Shared `AppRuntime`, `ThemeTokens`, `hello_counter`, `stress_10k_240hz`, and the measured PE / heap / allocation / latency gates in `WP-15`. |

### Verified WP-15 Gates

- **Workspace inventory**: 28 packages = 24 library crates + 2 CLI tools + 2 examples (`hello_counter`, `stress_10k_240hz`).
- **Static stripped PE** (`stress_10k_240hz.exe`, `--profile dist-size --locked`, `desktop,gpu,text-native,kit`): `file_bytes = 260,096 B` (`<= 2,500,000 B`), `.text = 204,800 B`, `.rdata = 46,080 B`, `.pdata = 6,656 B`, `.data = 672 B`.
- **Dynamic `kpui_bench --release --gate --scenario stress_10k_240hz --json`**: `total_heap_bytes = 2,270,727 B` (`<= 3,145,728 B`) = `structural_bytes = 1,550,468 B` (`<= 1,572,864 B`) + `text_cache = 0 B` (`<= 786,432 B`) + `scratch_bytes / peak_staging_bytes = 720,259 B` (`<= 786,432 B`). `alloc_count = 0`, `steady_alloc_bytes = 0`.
- **Latency**: `warmup_frames = 60`, `sample_count = 1000`, `p50 = 0.1 us`, `p95 = 0.2 us` (`<= 1,150 us`), `p99 = 0.2 us`, `p99_9 = 0.3 us`.
- **Policy / self-test**: `rs_files = 294`, `max_rs_lines = 497`, `manifests = 29`, `family_manifests = 3`, `warmed_emit_alloc_bytes = 0`.
- **AOT SM5.0 HLSL** (`kpui_hal_d3d11`): 4 core pipelines; 9 stripped `.cso` blobs total `10,680 B` (`< 60 KB`).

## v0.1.0-alpha（Wave-0 契约冻结基线 Revision v3 — 历史基线，已由 M2 取代）

> **历史基线说明**：Wave-0 记录 27 包拓扑、定长 ABI 与静态策略门禁；当前安装与 CI 兼容版本以文首 M2 `compatible_kpui_rev` 为准。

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

| **`Wave-0 / M0` 契约冻结** | 27 包无环拓扑、冻结八大扩展签名与 ABI 记录、静态策略与 `rustdoc --test` 文档门禁 | 历史基线（由 M2 取代） |
| **`M1` 内核与事务** | `SlotPagePool`、`ScopePayloadBank`、`ReconcileKey` 对账、`StoreState` 多域事务与 `ComponentDriver` | 已实现 |
| **`M2` 布局、排版与 D3D11** | 五阶段分段线性布局、双轨 `Arc<ParagraphLayout>`、Win32 + DComp、D3D11 AOT、`WP-29a` 标量参考、`WP-07a` `TestHost` + Oracle 1、`WP-15` 双示例与实测门禁 | 当前实现基线 |
| **`M3` IME、虚拟化与组件族** | `TextSession` 中文 IME、内联目录 B+Tree `VirtualIndex`、`kpui_base`、`kpui_kit`、三大零 Feature 组件族与 UIA | 规划中 |
| **`M5` SIMD CPU / WARP / 总验收** | `WP-29b` `64×64` SIMD CPU 后端、WARP 遮挡快路径、`kpui_inspect` / `kpui_mcp` 与框架总验收 | 规划中 |
| **`M4` Kode 工作台** | 在独立仓库 `kongweiguang/kode` 基于公开契约构建超轻量高性能开源编辑器工作台 | M5 框架总验收后启动 |
| **`M6` 插件运行时与多平台** | `SpecChunk` v1 跨进程/Wasm 动态插件宿主及 macOS Metal / Linux Wayland 原生后端 | 后续规划 |
