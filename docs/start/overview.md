<!-- @author kongweiguang -->
# 什么是 KPUI

KPUI 是一个面向桌面软件与 AI 协作编程的 **Rust 原生 UI 框架**：它把“高帧率响应”“极小发行体积”和“简单可预测的编程模型”放在同一个内核里，而不是让你在性能和开发体验之间二选一。

- **原生 GPU + 内置 CPU 双渲染后端**：Windows 桌面默认直连 `Direct3D 11 + DirectComposition`；在无显卡、CI 无头测试或超轻量工具场景下，也可以切换内置纯 CPU 光栅器。
- **极小的依赖与体积**：核心链路不依赖 `wgpu`、`naga`、`winit`、`tokio`、`serde` 或捆绑 ICU 字典。示例压测程序剥离后仅 **260 KB**。
- **局部更新严格正比于变化**：10,000 节点场景下，温态交互零堆分配，单帧耗时 `p95 = 0.2 us`。
- **单态化、无生命周期传染**：界面声明代码没有 `'a` 生命周期地狱，没有嵌套 20 层的泛型返回类型，也没有每行一个 `Box<dyn Fn>` 闭包。
- **原生面向 AI Coding Agent**：提供可直接安装的 [KPUI Agent Skill](/start/ai-workflow/)（`SKILL.md`）、无头确定性测试、结构化诊断码（`KUI001–KUI025`）与 `kpui_mcp` 检查工具，让 AI 写完界面可以直接验证并修复问题。

```mermaid
flowchart LR
    State["应用状态 & 事务"] --> Emit["SlotWriter 声明界面"]
    Emit --> Reconcile["稳定键对账 (NodeKey / RowKey)"]
    Reconcile --> Layout["布局求解 & 虚拟列表"]
    Layout --> Scene["驻留场景 & 合成屏障"]
    Scene --> Render["Direct3D 11 GPU / SIMD CPU"]
```

## 和其他 Rust UI 框架怎么选？

| 维度 | `GPUI` | `Egui` | `Iced / Xilem` | `KPUI` |
| --- | --- | --- | --- | --- |
| **渲染方式** | 纯 GPU | GPU 为主（常见 `wgpu`） | GPU（`wgpu` / tiny-skia） | **原生 D3D11 GPU + SIMD CPU 双后端** |
| **更新模型** | 保留式 + 实体树 | 即时模式（全树重跑） | 声明式泛型树 | **局部增量保留架构**（改哪里算哪里） |
| **体积与依赖** | 偏重 | 含 `wgpu` 较大 | 偏重 + 泛型编译慢 | **极简核心，目标 `<= 2.5 MB`** |
| **编码体验** | 实体上下文与闭包较多 | 简单直接，复杂排版弱 | 泛型嵌套较深 | **无 `'a` 传染、强类型路由、相位防重入** |
| **测试与 AI 协作** | 依赖真实窗口或手动截图 | 无头测试支持一般 | 编译报错长、AI 易卡壳 | **内置无头 `TestHost`、因果诊断与 `kpui_mcp`** |

## KPUI 适合做什么？

- **代码编辑器、终端与开发工具**：需要 240Hz 丝滑滚动、大文件虚拟化、分屏停靠面板、可靠中文输入法与低内存占用。
- **数据工具与桌面控制台**：需要几十万行数据表格、虚拟树、多栏布局和即时主题切换。
- **需要严格体积与内存预算的小工具**：关闭默认 GPU Feature 后，纯 CPU 模式甚至可以不链接 `d3d11.dll`。

## 常见问题（FAQ）

### 文档里的 “Win32” 是不是指 32 位系统？

不是。**Win32** 是微软沿用至今的 Windows 原生 C API 总称（32 位和 64 位 Windows 都使用它）。KPUI 直接通过 `windows-sys` 调用 Win32 / DWM / DirectComposition / IMM32 / UIA，而不依赖 `winit`，以此解决拖拽缩放黑边、中文输入法候选框漂移、弹窗抢焦点和模态缩放重入崩溃等顽疾。

KPUI **只面向 64 位平台**：主攻 Windows `x86_64`，底层结构同时兼容 Windows `ARM64`（`aarch64`）。

### 如何选择 GPU 还是 CPU 渲染？

通过 Cargo Feature 自由装配：

- **默认（GPU）**：`default = ["desktop", "gpu", "text-native", "kit"]`，使用原生 Direct3D 11 + DirectComposition，无硬件显卡时支持 D3D11 WARP 软件适配器。
- **纯 CPU（极致轻量）**：关闭默认 Feature，开启 `["desktop", "cpu", "text-native", "kit"]`，不链接显卡驱动栈。
- **双后端同时编入**：同时开启 `gpu` 和 `cpu`，可在运行时按设置或驱动异常恢复策略切换。

### 有跨平台计划吗？

有的。当前核心、样式、布局、组件和扩展协议 **100% 与操作系统无关**；在完成 Windows 平台与首批生态应用打磨后，后续计划通过独立后端包接入 **macOS（AppKit + Metal + CoreText）** 与 **Linux（Wayland + Vulkan）**。

### KPUI 和 Kode 是什么关系？

KPUI 是纯粹的通用 UI 框架（**Apache-2.0**）；[Kode](https://github.com/kongweiguang/kode) 是基于 KPUI 公开扩展点构建的开源代码编辑器与终端工作台（**GPL-3.0-or-later**），两个仓库完全解耦。

下一步：直接进入 [快速开始](/start/quickstart/) 跑通你的第一个桌面窗口，或先看 [核心概念](/start/concepts/) 了解 KPUI 的心智模型。
