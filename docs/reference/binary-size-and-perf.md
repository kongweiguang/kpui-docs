<!-- @author kongweiguang -->
# 发行包体积预算、内存账本与 `kpui_bench` 压测门禁

KPUI 已将体积、堆内存、空闲唤醒与高刷帧耗时设为**可执行的持续集成硬门禁**。当前 `M2 / WP-15` 基线固定到 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`；静态 PE、10k 节点总堆、稳态分配与帧延迟均来自 `stress_10k_240hz` 实测。

::: info 实现状态说明
- **M1 + M2 已实现**（兼容基线 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`）；`WP-15` 的 `--scenario`、`--gate`、`stress_10k_240hz` 实测门禁已启用。
- **PE 实测**：`stress_10k_240hz.exe`（`--profile dist-size --locked`，`desktop,gpu,text-native,kit`）为 `260,096 B`，其中 `.text 204,800 B`、`.rdata 46,080 B`、`.pdata 6,656 B`、`.data 672 B`。
- **堆与延迟实测**：峰值 `2,270,727 B` = 结构 `1,550,468 B` + 文本缓存 `0 B` + 暂存峰值 `720,259 B`；温态分配 `0`，`p50=0.1 us`、`p95=0.2 us`、`p99=0.2 us`、`p99.9=0.3 us`。
- **M2 AOT 着色器实测**：D3D11 4 条核心管线共 9 个剥离 `.cso`，合计 `10,680 B`。
- **仍规划**：WP-07b 三预言机、M3 B+Tree `VirtualIndex` / `TextSession` IME，以及 M5 SIMD CPU / WARP 快路径。
:::

## WP-15 `stress_10k_240hz` 精确实测结果（SHA `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`）

| 项目 | 精确结果与门限 |
| --- | --- |
| 静态 stripped PE `file_bytes` | `260,096 B`（`<= 2,500,000 B`）；`.text = 204,800 B`、`.rdata = 46,080 B`、`.pdata = 6,656 B`、`.data = 672 B` |
| 动态 `total_heap_bytes` | `2,270,727 B`（`<= 3,145,728 B`）= `structural_bytes 1,550,468 B`（`<= 1,572,864 B`）+ `text_cache 0 B`（`<= 786,432 B`）+ `scratch_bytes / peak_staging_bytes 720,259 B`（`<= 786,432 B`） |
| 温态分配与采样 | `alloc_count = 0`、`steady_alloc_bytes = 0`、`warmup_frames = 60`、`sample_count = 1000` |
| 延迟 | `p50 = 0.1 us`、`p95 = 0.2 us`（`<= 1,150 us`）、`p99 = 0.2 us`、`p99_9 = 0.3 us` |
| D3D11 AOT 着色器 | 4 条核心管线、9 个剥离 `.cso`，合计 `10,680 B`（`< 60 KB`）|

## 1. 四大生产级硬性门禁总表

| 门禁指标 | 红线阈值 | 测量夹具与精确统计边界 |
| --- | --- | --- |
| **Windows GPU 基础发行包体积** | **`<= 2.5 MB` (`2,500,000 Bytes`)** | `WP-15` 完整运行时 `stress_10k_240hz.exe`（`desktop,gpu,text-native,kit`，`--profile dist-size --locked` 磁盘剥离符号 PE 长度；注：当前 Wave-0 双槽契约夹具 `hello_counter.exe` 为 `~109.6 KB` 基线，不冒充完整运行时体积） |
| **10,000 挂载节点框架总堆内存** | **`<= 3.00 MiB` (`3,145,728 Bytes`)** | 精确由三部分组成：**`1,572,864 B (1.50 MiB)` 常驻结构堆 + `786,432 B (768 KiB)` 默认排版缓存（驻留 + `Arc` 钉住）+ `786,432 B (768 KiB)` 瞬态发射/页池余量** |
| **静止窗口 5 秒内唤醒与帧生成** | **`== 0`** | 无活跃动画且光标 15 秒超时停闪后，主消息泵 `MsgWaitForMultipleObjectsEx(INFINITE)` 唤醒次数严格为 `0`（违者报 `KUI012`） |
| **240Hz 温态局部交互 CPU 活跃耗时** | **`p95 <= 1.15 ms`** | 10,000 静态节点旁执行单行选中或 16B `PropBinding` 动画，预热后完整帧（发射+对账+回收）净新增堆分配 `== 0 Bytes` 且活跃 CPU p95 `<= 1.15 ms` |

## 2. `<= 2.5 MB` Windows PE 发行包是如何炼成的？

常规现代 Rust GUI 空窗动辄 18～45 MB，90% 体积来自三大块：`wgpu + naga` 运行时着色器编译器（~10–14 MB）、`icu4x` 静态 Unicode 断行/归一化大字典（~4–6 MB）、以及 20 层嵌套泛型视图单态化导致的 `.text` 段暴涨。KPUI 从架构源头逐一斩断：

1. **构建期离线 AOT `.cso` 着色器**：`kpui_shader_build` 在 `build.rs` 调用 `D3DCompile(O3)` + `D3DStripShader` 剥离反射表；M2 实测 4 条核心 HLSL 管线的 9 个 `.cso` 合计 **`10,680 B`**（预算 `< 60 KB`）。
2. **复用 OS 常驻 `DirectWrite`**：`kpui_text_windows` 仅含 ~180 KB 薄 COM 绑定胶水，**0 KB 捆绑字库与 Unicode 大字典**（便携排版器 `kpui_text_portable` 仅在无头测试或显式勾选时参与编译）。
3. **单态化 `SlotWriter` 与零 Feature 兄弟组件族**：UI 发射函数无泛型返回树；未勾选的 `kpui_dock` / `kpui_data` / `kpui_canvas` 以及外部工具 `kpui_mcp` / `kpui_bench` 在最终 `.exe` 中占 **0 Bytes**。
4. **发行链接配置**：

```toml
[profile.release]
opt-level = "s"
lto = "fat"
codegen-units = 1
panic = "abort"
strip = "symbols"
debug = 0
incremental = false

[profile.dist-size]
inherits = "release"
opt-level = "z"
```

## 3. 10,000 节点与百万行虚拟化精确字节分账模型

```mermaid
flowchart TD
    Root["进程内存审计总账 (kpui_bench)"]
    Root --> F["10k 节点框架总堆上限: 3,145,728 B (3.00 MiB)"]
    F --> S["1a. 已提交结构框架堆: <= 1,572,864 B (1.50 MiB)"]
    F --> T["1b. 默认排版缓存 (驻留 + 外部 Arc 钉住): <= 786,432 B (768 KiB)"]
    F --> P["1c. 瞬态暂存/页池容量余量: <= 786,432 B (768 KiB, 稳态 0 新分配)"]
    Root --> I["2. 百万行内联目录 B+Tree VirtualIndex (64,544 B 完整初始树 + 240 页覆写池)"]
    Root --> A["3. 下游应用业务模型堆 (如 Kode 文档缓冲与语法树, 独立计入进程预算)"]
    Root --> V["4. GPU 显存账本 (GpuResourceLedger + 非 Clone 线性 ResourceLease)"]
```

| 内存账本分类 | 精确计入范围 | 权威字节预算与上界约束 |
| --- | --- | --- |
| **1a. 已提交结构框架堆** | `stress_10k_240hz`（10,000 节点，约 250 个规范 `Scope`）：`SlotPagePool` 已提交页、`NodeArena`、`ScopePayloadBank`、`LayoutStore`（32B `LayoutBox` + 16B `LayoutMemo`）、`SceneStore`、`StyleTable`（`< 16 KiB`）、路由与正反向订阅表 | **`<= 1,572,864 B`（`1.50 MiB`）** |
| **1b. 默认运行时排版缓存** | `TextCacheBudget::compact_ui()` 下 L1–L5 缓存：**同时计入 LRU 表内 `resident_bytes` 与外部场景/布局持有的 `Arc<ParagraphLayout>` `externally_pinned_bytes`** | **`<= 786,432 B`（`768 KiB`）**（多文档工作台可显式启用 `workbench()` `~2.69 MiB` 档，纳入 `< 50 MB` 整机进程预算） |
| **1c. 瞬态发射与页池余量** | 双缓冲候选块暂存、`ScratchStack`、布局工作栈与页池大小类空闲容量余量 | **`<= 786,432 B`（`768 KiB`）**；**`1a + 1b + 1c` 合计精确 `<= 3,145,728 B`（`3.00 MiB`）**，且温态局部帧净新增分配 `== 0 B` |
| **2. 百万行虚拟列表索引** | 内联目录动态 `128..=256` B+Tree `VirtualIndex` + `240` 页 `f32` 实测高度覆写池 | 初始紧凑叶子摘要 **`3,907 × 16 B = 62,512 B`（`~61.0 KiB`）** + `123 × 16 B + 64 B` 内联目录 = **`64,544 B`（`~63.0 KiB`）完整初始 B+Tree**；`240` 页覆写池 **`255,360 B < 256 KiB`** |
| **3. GPU 显存账本** | 单色字形图集（`512² R8` = `256 KiB` 起步）、彩色图集（无彩色字形时 `0 B`）、实例环与可选 `512²` 瓦片（上限 `16 MiB`） | 由 `GpuResourceLedger` 与**禁止 `Clone` 的线性 `ResourceLease`** 逐页即时钉住并随 `SubmissionId` 栅栏核销 |

## 4. `kpui_bench` CLI 自动化核验命令参考

`tools/kpui_bench` 是独立于运行时的外部核验进程，违规时返回非零退出码阻断 CI：

| CLI 参数 | 实施状态 | 核验职责与门禁契约 |
| --- | --- | --- |
| `--self-test` | `Wave-0` 已实装 | 校验核心 ABI 定长尺寸（`Slot == 32B`, `LayoutBox == 32B`, `LayoutMemo == 16B`, `ActionBinding == 16B`, `PropBinding == 16B`, `QuadInstance == 48B`, `GlyphInstance == 32B`, `SpecChunkHeader == 40B`, `SpecNodeRecordV1 == 32B`, `SpecActionRecordV1 == 16B`）及负向超限自检 |
| `--check-policy` | `Wave-0` 已实装 | 机械扫描全仓：单 `.rs <= 500 行`、零 `mod.rs`、`@author kongweiguang` 头部、Cargo 元数据零黑名单重依赖、`crates/families/*` 零 `[features]`、MSRV 继承与受控 `unsafe` 模块白名单 |
| `--verify-markdown <dir>` | `Wave-0` 已实装 | 校验文档站 16×2 双语路由对称性、`llms.txt` 必填元数据头、禁用陈旧标识符拦截，并调用 **`rustdoc --test`** 对未标 `ignore` 的 Rust 代码块执行真实编译与运行验证 |
| `--binary <path>` | `Wave-0` 已实装 | 解析真实 Stripped PE `.exe` 文件总长及 **`.text` / `.rdata` / `.pdata`** 节体积分布，硬校验体积上限 |
| `--scenario <name>` | `M2 / WP-15` 已实装 | 运行指定命名负载；当前已验收场景为 `stress_10k_240hz` |
| `--gate` | `M2 / WP-15` 已实装 | 运行策略检查及 `stress_10k_240hz` 总堆、稳态零分配、帧延迟和 PE 门禁 |
| `--json` | `Wave-0` 已实装 | 输出带 Git 提交、工具链、Profile 与硬件元数据的确定性 JSON 报告 |

```powershell
# 1. 运行 Wave-0 ABI 尺寸与工程规范自检
cargo run -p kpui_bench -- --self-test --json
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --check-policy
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 2. 构建 kpui 门面并跨仓编译核验双语文档站 Markdown 与 Rust 代码块
cargo build -p kpui --all-features --locked
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --verify-markdown ../kpui-docs/docs
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 3. 构建并审计 WP-15 stress_10k_240hz.exe 的 PE 节分布
cargo build -p stress_10k_240hz --profile dist-size --locked
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --binary target/dist-size/stress_10k_240hz.exe --max-bytes 2500000 --json
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 4. 运行 WP-15 动态堆与延迟门禁
cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json
```
