---
layout: home
hero:
  name: KPUI
  text: 超高性能、2.5 MB 级 Agent-First Rust 原生 UI 框架
  tagline: 砍掉一切人类语法糖税与 wgpu/ICU 体积膨胀：单态化 32B 分页槽表、Direct3D 11 AOT 原生管线、动态 B+Tree 百万行虚拟化与零截图因果几何 Linter。
  image:
    src: /kpui-icon.svg
    alt: KPUI icon
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/quickstart
    - theme: alt
      text: 核心心智模型
      link: /guide/mental-model
    - theme: alt
      text: AI 编程指南
      link: /guide/ai-skill
    - theme: alt
      text: GitHub
      link: https://github.com/kongweiguang/kpui
features:
  - icon: ⚡
    title: 局部更新严格正比于视觉变化
    details: 64 KiB 分页槽池（SlotPagePool）+ ScopePayloadBank + LayoutDeps 几何防火墙 + 驻留 RenderChunk，10,000 静态节点旁跑 240Hz 动画稳态 0 堆分配、p95 <= 1.15 ms。
  - icon: 📦
    title: Windows GPU 发行包 <= 2.5 MB
    details: 核心零 wgpu、零 naga、零 winit、零 tokio、零 serde、零捆绑 ICU 大字典；构建期离线编译 AOT .cso 着色器 + DirectWrite 原生共享塑形。
  - icon: 🤖
    title: 100% Agent-First 单态化设计
    details: 渲染树零 'a 生命周期传染、零嵌套泛型返回膨胀、零行级 Box<dyn Fn> 闭包；Idle + 7 活跃相位 PhaseGuard 从根源消灭 RefCell 重入崩溃。
  - icon: 📐
    title: ~61 KiB 叶子摘要撑起 100 万变高行
    details: 内联目录 B+Tree VirtualIndex（62,512 B 叶子摘要 / 64,544 B 完整初始树）+ DocPx(f64) 视口投射 + 累积 f64 共享边 DPI 对齐，3000 万像素深处保持 < 0.0001px 稳定。
  - icon: 🧩
    title: 严格 SOLID 开闭原则与八大扩展家族
    details: 封闭内核搭配八大开放扩展家族（ComponentDriver、LayoutAlgorithm、CanvasPainter、RenderPass、PluginTransport + 宿主 validate_spec_chunk），零侵入无限扩展。
  - icon: 🔍
    title: 因果几何 Linter (KUI001-025) 与三预言机
    details: 内置 TestHost 确定性时钟、KUI015 三大等价预言机与 #[track_caller] 结构化 causes 因果链，毫秒级抓出文本意外裁切与增量缓存失步。
---

<!-- @author kongweiguang -->

::: info 当前工程状态：`Wave-0` 契约冻结基线（`v0.1.0-alpha`）vs `M1–M6` 引擎路线图
`kpui` 当前处于 **`Wave-0` 核心契约与静态门禁基线阶段**（锚定兼容版本 `e9bf974ec1bb4f4f8c3bc0800017fe5c9862e307`：27 包无环工作区、定长 ABI 记录、Tier-1 `kpui_style`、受检代际句柄与 `kpui_bench` 策略校验器已可编译验证；`publish = false` 期间通过锚定 Git `rev` 或本地 `path` 引入）。完整桌面/无头运行时正按 **`M1`（内核事务）→ `M2`（布局/排版/D3D11/`WP-29a` 标量参考/`WP-07b` TestHost）→ `M3`（IME/虚拟化/组件族）→ `M5`（`WP-29b` SIMD CPU/WARP/MCP/总验收）** 顺序推进，验收后驱动下游 [Kode 工作台](https://github.com/kongweiguang/kode)（`M4`）。
:::

## 全站 16 大核心章节导航

| 你的目标 | 推荐入口 |
| --- | --- |
| 理解 KPUI 为什么抛弃传统 GUI 语法糖、如何同时达成 240Hz 与 `<= 2.5 MB` | [架构总览与设计哲学](/guide/what-is-kpui) |
| 配置 Git / 本地依赖并跑通 `cargo run -p hello_counter` 零 `.unwrap` 基线示例 | [快速开始](/guide/quickstart) |
| 分清持久 `NodeId` 与瞬态 `Slot`、`ReconcileKey`、`ScopePayloadBank` 与 `DirtyFlags` | [心智模型：身份对账与相位机](/guide/mental-model) |
| 配置 Claude Code / Codex / Antigravity 一次写对 KPUI 代码并闭环自检 | [AI Agent 编程指南](/guide/ai-skill) |
| 深入 32B 纯整型 `Slot`、`ActionBinding { route: RouteId }` 与 `u32::MAX` 代际退役 | [分页槽表与相位防重入状态机](/core/slot-and-state) |
| 掌握五阶段约束求解、共享边分数 DPI 对齐与动态 B+Tree 百万行虚拟化 | [五阶段约束布局与百万行虚拟化](/core/layout-and-virtualization) |
| 理解单一排版事实源 `Arc<ParagraphLayout>`、`GlyphCacheId` 与中文 IME 选区保护 | [双轨字体排版与中文 IME 会话](/core/text-and-ime) |
| 探究逻辑 `RetainedGlyph` 页代际钉住、`RenderOp` 合成屏障与 DComp 部分呈现 | [驻留场景、D3D11 AOT 与 SIMD CPU](/core/scene-and-rendering) |
| 浏览八大开放扩展家族、Tier-1 `kpui_style`、AOT 着色器与 40B `SpecChunk` v1 沙箱 | [八大开放扩展家族](/extensions/overview) · [样式与底座](/extensions/headless-base-and-kit) · [画布与着色器](/extensions/custom-canvas-and-shaders) · [插件沙箱](/extensions/plugin-sandbox) |
| 查阅 `KUI001–KUI025`、三大等价预言机、内存五账本、`kpui_bench` CLI 与 27 包矩阵 | [TestHost 与 Linter](/reference/testing-and-linter) · [体积与性能门禁](/reference/binary-size-and-perf) · [模块与 Feature](/reference/crates-and-features) · [变更日志](/reference/changelog) |
