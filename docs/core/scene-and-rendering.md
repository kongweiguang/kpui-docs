<!-- @author kongweiguang -->
# 驻留场景、图集代际钉住、`RenderOp` 屏障与 D3D11 / SIMD CPU 渲染

`kpui_scene`、`kpui_render`、`kpui_hal_d3d11` 与 `kpui_renderer_cpu` 构成了零 `wgpu/naga` 依赖的高吞吐渲染后端，在保证 4K 240Hz 极低延迟与 `<= 2.5 MB` 发行包的同时，从协议层根除了驻留字形陈旧 UV、帧准备中途图集页互踢、跨透明层乱序合批与交换链部分重绘花屏四大图形顽疾。

::: info 实现状态说明
- **M1 + M2 已实现**（兼容基线 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`）：共享运行时与 `FramePlan`、逻辑驻留渲染流程、`RenderOp` 屏障、Win32 + DirectComposition 呈现宿主、D3D11 4 条 AOT `.cso` 管线，以及 `WP-29a` `kernel_scalar` 标量参考光栅器。
- **WP-07a 已实现**：`TestHost` 与 KUI015 Oracle 1；完整三预言机 `WP-07b` 仍规划中。
- **M5 仍规划**：`WP-29b` `64×64` SIMD CPU 后端与 WARP 遮挡快路径。当前 M2 D3D11 基线没有包含该 WARP 优化路径。
:::

## 1. `kpui_scene::FramePlan`、逻辑 `RetainedGlyph` 与逐页即时钉住协议

为了保持严格无环的单向依赖（`kpui_render --> kpui_scene`），后端无关的逻辑帧计划 **`FramePlan` 唯一归属 `kpui_scene`**（由 `SceneStore::plan() -> Result<FramePlan, SceneError>` 生成，供 `kpui_render::RenderBackend::prepare(&FramePlan, ...)` 单向消费）。

同时，如果驻留场景块永久缓存物理图集坐标 `atlas_uv`，或等到整帧所有字形解析完毕后才批量钉住图集页，后续未命中字形在分配空间时就可能把同一帧前序刚解析好的图集页淘汰覆盖！KPUI 执行严格的**逐页即时线性钉住协议**：

| 层级 | 数据结构 | 存储内容与线性租约生命周期 |
| --- | --- | --- |
| `kpui_scene` | `RetainedGlyph` & `FramePlan` | 保存稳定的 `Q6`（`1/64 px`）逻辑 `GlyphCacheId(u64)`、位置、颜色与变换/裁剪句柄，以及带屏障的 `RenderOp` 与无重叠 `DamageRect` 计划，完全不含物理 UV 或 GPU 指针 |
| `kpui_render` | 禁止 `Clone` 的线性 `ResourceLease` | `ResourceLease` **严禁实现 `Clone`**！`GpuResourceLedger` 维护权威钉住表，同时核验账本实例 ID、资源 ID、`DeviceGeneration` 与存活状态，杜绝克隆租约提前 `retire` 或异源账本伪造钉住（违者报 `KUI020`） |
| `prepare -> submit` | 逐页即时钉住（Immediate Per-Page Pinning） | 在 `prepare()` 中每解析命中或新建一张图集页，**当场立即签发钉住守卫并移入 `PreparedFrame`**（若帧准备中途失败则自动全部解钉），提交后所有权转移至 `SubmissionId` GPU 栅栏，直至 `poll_completed()` 确认完成后才释放；LRU 分配器**绝不可能淘汰同帧已解析页或在途提交页** |

## 2. `RenderOp` 显式合成屏障、组透明度隔离与 `BoundsTree`

UI 天然呈现“卡片背景 A → 文字 A → 卡片背景 B → 文字 B”交替结构。`SceneStore::plan` 先将绘制树降级为带显式屏障的 `RenderOp` 流（`Draw`, `PushClip/PopClip`, `BeginLayer/EndLayer/Composite`, `CustomPass`, `ExternalSurface`, `Barrier`）：

1. **屏障内安全乱序合批（`BoundsTree`）**：
   - 仅在同一渲染目标、相同混合语义、兼容裁剪祖先且无外部读写依赖的**无屏障区间内**启用空间乱序合批。
   - 计算含阴影、边框、`+1px` AA 边缘与斜体 `ink_bounds` 的保守物理覆盖框，若与最大相交前驱批次 $b_{\text{dep}}$ 同管线且其后无更高相交批次则安全尾追保序，否则归并至严格排在 $b_{\text{dep}}$ 之后的兼容批次或新建批次（违规报 `KUI021`）。
2. **组透明度离屏隔离层（Group Opacity Isolation）**：
   - 当含潜在重叠子节点的父组设置 `0.0 < opacity < 1.0`（例如 `0.5`）时，绝不直接改写子节点 Alpha（否则重叠处透明度会错误叠加为 $1 - (1 - 0.5)^2 = 0.75$），而是自动插入 `BeginLayer -> Draw -> EndLayer -> Composite` 先在离屏中间层完成不透明组合，再按 `0.5` 整体合成一次。

## 3. `i128` 防溢出无重叠脏区合并与 DirectComposition `FLIP_SEQUENTIAL` 呈现

```mermaid
flowchart LR
    Delta["节点变更: D = expand(old_ink ∪ new_ink)"] --> Clip["裁剪至物理表面边界 & i64 边长 / i128 精确面积防溢出运算"]
    Clip --> Merge["add_damage_rect: 空框守卫 + 相交必合并, 超 4 块合并最小浪费面积对"]
    Merge --> Check{"每表面独立历史环 needs_full_present?"}
    Check -->|是: 首帧/步进或步进内 Resize/设备恢复/解隐/Age > 4| Full["整视口清理重绘 Present1 + DComp Commit, 复位 needs_full_present"]
    Check -->|否: 后台缓冲历史连续有效| Partial["聚合 Buffer Age 脏矩形集执行 Present1 局部呈现"]
```

- **`i128` 精确面积防溢出损伤合并**：脏矩形并入 `old_ink ∪ new_ink`，先检查 `is_empty()` 守卫，再将 `i32` 坐标提升为 `i64` 求宽高、提升为 **`i128` 计算精确面积**（绝不饱和截断或溢出），输出 `<= 4` 个两两**零交集**的 `DamageRect`。
- **`WS_EX_NOREDIRECTIONBITMAP` + `DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL` + 每表面独立 `DamageHistoryRing`**：
  - 主窗口与每个独立跨窗 `Popup` 表面各自维护独立 `DamageHistoryRing`（仅在 `Present1` 成功后推进），结合双轴独立 `256px` 步进滞回 `SurfaceExtent` 与 `+350 ms` 非阻塞定时设备丢失恢复，零黑边、零主线程 `sleep` 阻塞。

## 4. 三阶自适应滚动、D3D11 AOT 与参考优先 CPU 光栅（`WP-29a -> WP-07b -> WP-29b`）

1. **三阶自适应滚动**：① 小面板 `TransformOnly` 纯改矩阵；② 编辑器与百万行列表主力 `RetainedCommandReplay` + 滚轮期 120ms `HoverFreeze`（冻结悬停重绘但实时同步命中矩阵）；③ `> 2,000` 复杂矢量路径画布按需升降级 `512×512` `RasterTiles`（全局上限 `16 MiB`）。
2. **D3D11 AOT 管线与计划中的 WARP `OpaqueCore` 剔除**：M2 已实现 `kpui_shader_build` 离线编译的 `AnalyticQuad`、`MonoGlyph`、`ColorSprite`、`LayerComposite` 四条 `.cso` 管线；M5 仍计划识别 WARP 软件显卡并开启向内缩进 `R_max + 1px` 的保守遮挡剔除。
3. **M2 参考优先的 `64×64` L1-Tile CPU 真值基座**：M2 先交付 100% Safe Rust 的七步预乘 sRGB 标量参考光栅器 **`WP-29a` `kernel_scalar`**，作为后续 `WP-07b` KUI015 Oracle 3 的像素真值基准；M5 再规划 `WP-29b` `64 × 64 × 4B = 16 KiB` 常驻 L1 的 AVX2/NEON `kernel_simd` 与 Windows DIB 加速。
