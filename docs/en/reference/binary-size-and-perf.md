<!-- @author kongweiguang -->
# Binary Size, Heap Accounting & `kpui_bench` CLI

KPUI makes binary size, heap, idle wakeups, and high-refresh frame time **executable CI release gates**. The current `M2 / WP-15` baseline is pinned to `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`; stripped PE, 10k-node heap, warm allocation, and latency figures below are measured from `stress_10k_240hz`.

::: info Implementation Status
- **M1 + M2 implemented** at compatible revision `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`; the WP-15 `--scenario`, `--gate`, and `stress_10k_240hz` measured gates are active.
- **Measured PE**: `stress_10k_240hz.exe` (`--profile dist-size --locked`, `desktop,gpu,text-native,kit`) is `260,096 B`, with `.text 204,800 B`, `.rdata 46,080 B`, `.pdata 6,656 B`, and `.data 672 B`.
- **Measured heap and latency**: peak `2,270,727 B` = structural `1,550,468 B` + text cache `0 B` + peak staging `720,259 B`; warm allocations are `0`; `p50=0.1 us`, `p95=0.2 us`, `p99=0.2 us`, `p99.9=0.3 us`.
- **Measured M2 AOT shaders**: 4 D3D11 core pipelines across 9 stripped `.cso` blobs total `10,680 B`.
- **Still planned**: `WP-07b` three-oracle verification, M3 B+Tree `VirtualIndex` / `TextSession` IME, and M5 SIMD CPU / WARP fast path.
:::

## Exact WP-15 `stress_10k_240hz` Measurements (SHA `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`)

| Measure | Exact Result & Limit |
| --- | --- |
| Stripped PE `file_bytes` | `260,096 B` (`<= 2,500,000 B`); `.text = 204,800 B`, `.rdata = 46,080 B`, `.pdata = 6,656 B`, `.data = 672 B` |
| Dynamic `total_heap_bytes` | `2,270,727 B` (`<= 3,145,728 B`) = `structural_bytes 1,550,468 B` (`<= 1,572,864 B`) + `text_cache 0 B` (`<= 786,432 B`) + `scratch_bytes / peak_staging_bytes 720,259 B` (`<= 786,432 B`) |
| Warm allocation and samples | `alloc_count = 0`, `steady_alloc_bytes = 0`, `warmup_frames = 60`, `sample_count = 1000` |
| Latency | `p50 = 0.1 us`, `p95 = 0.2 us` (`<= 1,150 us`), `p99 = 0.2 us`, `p99_9 = 0.3 us` |
| D3D11 AOT shaders | 4 core pipelines, 9 stripped `.cso` blobs, `10,680 B` total (`< 60 KB`) |

## 1. Four Hard Production Release Budgets

| Gate Metric | Hard Threshold | Fixture & Exact Measurement Boundary |
| --- | --- | --- |
| **Windows `desktop-gpu` Stripped PE Size** | **`<= 2.5 MB` (`2,500,000 Bytes`)** | `WP-15` full runtime `stress_10k_240hz.exe` (`desktop,gpu,text-native,kit`, `--profile dist-size --locked` stripped `.exe` bytes on disk; distinct from the `~109.6 KB` Wave-0 two-slot `hello_counter.exe` contract baseline) |
| **10,000-Node Total Framework Heap** | **`<= 3.00 MiB` (`3,145,728 Bytes`)** | Exact sum of **`1,572,864 B (1.50 MiB)` committed structural heap + `786,432 B (768 KiB)` default text cache (resident + `Arc`-pinned) + `786,432 B (768 KiB)` transient/page headroom** |
| **5-Second Idle Window Wakeups** | **`== 0`** | Zero frames and zero timer wakeups once animations finish and the 15-second caret blink auto-suspends (`KUI012`) |
| **240Hz Active CPU Frame Work** | **`p95 <= 1.15 ms`** | Warmed localized interaction (row selection or 16B `PropBinding` tick) beside 10,000 static nodes with **`0 Bytes`** net steady-state heap allocation across full emit + reconcile + reclamation |

## 2. How KPUI Stays Under `2.5 MB` on Windows

Typical modern Rust GUI hello-world binaries weigh 18–45 MB due to three culprits: `wgpu + naga` runtime shader compilers (~10–14 MB), bundled `icu_*` segmentation/normalization tables (~4–6 MB), and deeply nested generic view trees bloating `.text`. KPUI eliminates all three structurally:

1. **Build-Time AOT `.cso` Shaders**: `kpui_shader_build` invokes `D3DCompile(O3)` + `D3DStripShader` during `build.rs`. M2 measured **`10,680 B`** across 9 stripped `.cso` blobs for the four core HLSL pipelines (under the `< 60 KB` budget).
2. **OS-Resident `DirectWrite` Typography**: `kpui_text_windows` adds ~180 KB of thin COM glue and **`0 KB` of bundled dictionaries or font blobs** (`kpui_text_portable` compiles only for headless tests or explicit portable targets).
3. **Monomorphic `SlotWriter` & Zero-Feature Families**: UI emitters return `()`, avoiding generic monomorphization explosion; unselected `kpui_dock` / `kpui_data` / `kpui_canvas` crates and external tools (`kpui_bench`, `kpui_mcp`) contribute **`0 Bytes`**.
4. **Release Linker Discipline**:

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

## 3. Exact Byte-Reconciled Memory Accounting Model

```mermaid
flowchart TD
    Root["Process Memory Audit (kpui_bench)"]
    Root --> F["10k-Node Total Framework Heap Cap: 3,145,728 B (3.00 MiB)"]
    F --> S["1a. Committed Structural Heap: <= 1,572,864 B (1.50 MiB)"]
    F --> T["1b. Default Text Cache (Resident + Arc-Pinned): <= 786,432 B (768 KiB)"]
    F --> P["1c. Transient & Page-Pool Headroom: <= 786,432 B (768 KiB, 0 Warm Net Allocs)"]
    Root --> I["2. 1M-Row Inline-Directory B+Tree VirtualIndex (64,544 B Tree + 240-Page Override Pool)"]
    Root --> A["3. Application Domain Heap (e.g. Kode Buffers & Syntax Trees, Tracked Separately)"]
    Root --> V["4. GPU Resource Ledger (GpuResourceLedger + Non-Clone Linear ResourceLease)"]
```

| Memory Sub-Ledger | Included Allocations | Exact Byte Budget & Bound Contract |
| --- | --- | --- |
| **1a. Committed Structural Framework Heap** | `stress_10k_240hz` (10,000 nodes across ~250 normalized `Scope`s): committed `SlotPagePool` pages, `NodeArena`, `ScopePayloadBank`, `LayoutStore` (32B `LayoutBox` + 16B `LayoutMemo`), `SceneStore`, `StyleTable` (`< 16 KiB`), routes & bidirectional topic graphs | **`<= 1,572,864 B` (`1.50 MiB`)** |
| **1b. Default Runtime Text Cache** | `TextCacheBudget::compact_ui()` across L1–L5 caches, counting **both LRU-resident bytes (`resident_bytes`) and externally `Arc`-pinned `ParagraphLayout` bytes (`externally_pinned_bytes`)** | **`<= 786,432 B` (`768 KiB`)** (multi-document editors may opt into `workbench()` `~2.69 MiB` under the `< 50 MB` process budget) |
| **1c. Transient & Page-Pool Headroom** | Staged candidate chunk emission/reconciliation scratch, layout work stacks, and pooled page size-class slack | **`<= 786,432 B` (`768 KiB`)**; **`1a + 1b + 1c` totals exactly `<= 3,145,728 B` (`3.00 MiB`)**, with **`0 B`** net allocation per warmed localized frame |
| **2. 1M-Row Virtualization Index** | Inline-directory `128..=256` B+Tree `VirtualIndex` + `240`-page `f32` measured-height override pool | **`3,907 × 16 B = 62,512 B` (`~61.0 KiB`)** packed leaf summaries + `123 × 16 B + 64 B` internal summaries = **`64,544 B` (`~63.0 KiB`) complete initial B+Tree**; `240`-page override pool = **`255,360 B < 256 KiB`** |
| **3. GPU Resource Ledger** | Monochrome glyph atlas (`512x512 R8` = `256 KiB` initial page), color sprite atlas (`0 B` until first color glyph), instance rings, optional `512x512` tiles (`<= 16 MiB` cap) | Audited via **non-`Clone` linear `ResourceLease`** tokens with immediate per-page atlas pinning through `SubmissionId` fence completion |

## 4. `kpui_bench` CLI Reference

`tools/kpui_bench` runs out-of-process and exits non-zero on any contract or threshold violation:

| CLI Flag | Status | Contract & Enforcement Behavior |
| --- | --- | --- |
| `--self-test` | Active (`Wave-0`) | Verifies fixed-ABI record sizes (`Slot == 32B`, `LayoutBox == 32B`, `LayoutMemo == 16B`, `ActionBinding == 16B`, `PropBinding == 16B`, `QuadInstance == 48B`, `GlyphInstance == 32B`, `SpecChunkHeader == 40B`, `SpecNodeRecordV1 == 32B`, `SpecActionRecordV1 == 16B`) plus negative over-budget self-checks |
| `--check-policy` | Active (`Wave-0`) | Enforces repository guardrails: `<= 500` lines per `.rs` file, zero `mod.rs`, `@author kongweiguang` headers, Cargo metadata banned-dependency denylist, empty `[features]` across `crates/families/*`, MSRV inheritance, and scoped `unsafe` module ownership |
| `--verify-markdown <dir>` | Active (`Wave-0`) | Audits `16 zh-CN == 16 en` route parity, mandated `llms.txt` headers, absence of stale identifiers, and runs **`rustdoc --test`** to compile and execute unmarked Rust documentation blocks against `libkpui` |
| `--binary <path>` | Active (`Wave-0`) | Inspects a real stripped PE `.exe` on disk, reporting total byte length and **`.text` / `.rdata` / `.pdata`** section sizes against `--max-bytes` |
| `--scenario <name>` | Active (`M2 / WP-15`) | Runs a named workload; the accepted current scenario is `stress_10k_240hz` |
| `--gate` | Active (`M2 / WP-15`) | Runs policy checks plus the `stress_10k_240hz` heap, warm zero-allocation, latency, and PE gates |
| `--json` | Active (`Wave-0`) | Emits deterministic JSON reports with Git revision, toolchain, profile, and hardware metadata |

```powershell
# 1. Verify Wave-0 ABI invariants and workspace engineering policies
cargo run -p kpui_bench -- --self-test --json
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --check-policy
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 2. Build kpui facade and compile-verify bilingual documentation & doctests
cargo build -p kpui --all-features --locked
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --verify-markdown ../kpui-docs/docs
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 3. Build and inspect the WP-15 stress_10k_240hz.exe PE sections
cargo build -p stress_10k_240hz --profile dist-size --locked
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

cargo run -p kpui_bench -- --binary target/dist-size/stress_10k_240hz.exe --max-bytes 2500000 --json
; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 4. Run the WP-15 dynamic heap and latency gate
cargo run -p kpui_bench --release -- --gate --scenario stress_10k_240hz --json
```
