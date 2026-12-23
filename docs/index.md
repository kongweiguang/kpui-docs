---
layout: home
hero:
  name: KPUI
  text: 超高性能、2.5 MB 级 Agent-First Rust 原生 UI 框架
  tagline: 以 M2 实测基线交付 32B 分页槽表、五阶段布局、DirectWrite / PinnedPortable 排版与 Direct3D 11 AOT；百万行 B+Tree 虚拟化仍列为 M3 目标。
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
    details: "`SlotPagePool` + `ScopePayloadBank` + `AppRuntime` 在 WP-15 夹具测得温态 0 次分配；10,000 节点 `p95 = 0.2 us`。"
  - icon: 📦
    title: Windows GPU 发行包 <= 2.5 MB
    details: "M2 `stress_10k_240hz.exe` stripped PE 实测 260,096 B（门限 2,500,000 B）；核心零 wgpu、naga、winit、tokio、serde 与捆绑 ICU 字典。"
  - icon: 🤖
    title: 100% Agent-First 单态化设计
    details: 渲染树零 'a 生命周期传染、零嵌套泛型返回膨胀、零行级 Box<dyn Fn> 闭包；Idle + 7 活跃相位 PhaseGuard 从根源消灭 RefCell 重入崩溃。
  - icon: 📐
    title: M3 规划：百万行动态 B+Tree 虚拟化
    details: "`VirtualIndex` 计划采用内联目录 B+Tree（初始 1M 行树目标账本 64,544 B）；当前 M2 基线已实现五阶段布局与累积 f64 共享边吸附。"
  - icon: 🧩
    title: 严格 SOLID 开闭原则与八大扩展家族
    details: 封闭内核搭配八大开放扩展家族（ComponentDriver、LayoutAlgorithm、CanvasPainter、RenderPass、PluginTransport + 宿主 validate_spec_chunk），零侵入无限扩展。
  - icon: 🔍
    title: TestHost Oracle 1 已实现，三预言机仍规划
    details: "`WP-07a` 提供 `TestHost` 与 KUI015 Oracle 1；完整 `WP-07b` 三预言机验收尚未完成。"
---

<!-- @author kongweiguang -->

::: info 当前工程状态：M2 实现基线（`v0.1.0-alpha`）与后续路线图
`M1 + M2` 已实装，当前兼容提交为 `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`。工作区共 **28 个包**（24 库 + 2 工具 + `hello_counter` / `stress_10k_240hz`）。WP-15 实测 `stress_10k_240hz.exe` 为 `260,096 B`，峰值堆 `2,270,727 B`，预热后 `alloc_count = 0`，`p95 = 0.2 us`。`WP-07b` 三预言机、M3（IME / B+Tree / 组件族）与 M5（SIMD CPU / WARP / MCP）仍规划中；M4 Kode 在 M5 总验收后启动。
:::

## 全站 16 大核心章节导航

| 你的目标 | 推荐入口 |
| --- | --- |
| 理解 KPUI 为什么抛弃传统 GUI 语法糖、如何同时达成 240Hz 与 `<= 2.5 MB` | [架构总览与设计哲学](/guide/what-is-kpui) |
| 快速了解 CPU/GPU 选型、Win32 与 64 位架构、跨平台计划、内存控制、Kode 与插件设计 | [常见问题（FAQ）](/guide/what-is-kpui#faq) |
| 配置 Git / 本地依赖并跑通 `cargo run -p hello_counter` 零 `.unwrap` 基线示例 | [快速开始](/guide/quickstart) |
| 分清持久 `NodeId` 与瞬态 `Slot`、`ReconcileKey`、`ScopePayloadBank` 与 `DirtyFlags` | [心智模型：身份对账与相位机](/guide/mental-model) |
| 配置 Claude Code / Codex / Antigravity 一次写对 KPUI 代码并闭环自检 | [AI Agent 编程指南](/guide/ai-skill) |
| 深入 32B 纯整型 `Slot`、`ActionBinding { route: RouteId }` 与 `u32::MAX` 代际退役 | [分页槽表与相位防重入状态机](/core/slot-and-state) |
| 掌握五阶段约束求解、共享边分数 DPI 对齐与动态 B+Tree 百万行虚拟化 | [五阶段约束布局与百万行虚拟化](/core/layout-and-virtualization) |
| 理解单一排版事实源 `Arc<ParagraphLayout>`、`GlyphCacheId` 与中文 IME 选区保护 | [双轨字体排版与中文 IME 会话](/core/text-and-ime) |
| 探究逻辑 `RetainedGlyph` 页代际钉住、`RenderOp` 合成屏障与 DComp 部分呈现 | [驻留场景、D3D11 AOT 与 SIMD CPU](/core/scene-and-rendering) |
| 浏览八大开放扩展家族、Tier-1 `kpui_style`、AOT 着色器与 40B `SpecChunk` v1 沙箱 | [八大开放扩展家族](/extensions/overview) · [样式与底座](/extensions/headless-base-and-kit) · [画布与着色器](/extensions/custom-canvas-and-shaders) · [插件沙箱](/extensions/plugin-sandbox) |
| 查阅 `KUI001–KUI025`、WP-07a Oracle 1、内存与 PE 实测、`kpui_bench` CLI 与 **28 包矩阵** | [TestHost 与 Linter](/reference/testing-and-linter) · [体积与性能门禁](/reference/binary-size-and-perf) · [模块与 Feature](/reference/crates-and-features) · [变更日志](/reference/changelog) |
