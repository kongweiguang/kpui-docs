<!-- @author kongweiguang -->
# 驻留场景、D3D11 AOT 与 SIMD CPU 渲染

`kpui_scene` 与 `kpui_render` 将前端声明与底层像素提交解耦，同时满足 4K 240Hz 高吞吐与极小可执行文件体积。

## SoA `BoundsTree` 空间乱序合批

UI 天然呈现“卡片背景 A → 文字 A → 卡片背景 B → 文字 B”交替结构。`BoundsTree` 按尺寸分三档、每页 8 槽 SoA 布局做快速相交检测：只要 A 与 B 屏幕包围盒不相交，即可在不破坏遮挡语义的前提下自动合并为“全部背景 1 批 + 全部文字 1 批”，将数千次管线切换压缩为个位数 DrawCall。

## 无重叠最小浪费面积脏区合并

局部重绘后端按 `DamageRect` 逐个设置 Scissor 绘制。若两个脏矩形存在交集，交集内的半透明阴影与抗锯齿字形边缘会被重复混合两次产生深色接缝。`add_damage_rect` 强制将一切相交矩形合并，并在总数超过 `MAX_DAMAGE_RECTS (4)` 时优先合并浪费面积最小的一对。

## Impeller 式 AOT 着色器与双后端兜底

- **原生 Direct3D 11 后端（`kpui_hal_d3d11`）**：`kpui_shader_build` 在 `build.rs` 构建期离线编译并剥离 4 条核心 HLSL 管线为 `.cso` 字节码（总计 `< 60 KB`），运行时零字符串编译、零 `wgpu/naga` 依赖；自动识别 `0x1414:0x8c` WARP 软件显卡激活不透明遮挡剔除；通过 `GpuResourceLedger` 实时审计每一字节显存。
- **独立 `64×64` L1-Tile SIMD CPU 后端（`kpui_renderer_cpu`）**：单瓦片 `16 KiB` 常驻 CPU L1 数据缓存，既可独立编译出极致轻量的无 GPU 工具包，又为 `TestHost` 提供确定性无头光栅化能力。
