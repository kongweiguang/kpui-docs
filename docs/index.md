---
layout: home
hero:
  name: KPUI
  text: 超高性能、2.5 MB 级 Agent-First Rust 原生 UI 框架
  tagline: 砍掉一切人类语法糖税与 wgpu/ICU 体积膨胀：单态化 32B 分页槽表、Direct3D 11 AOT 原生管线、61 KiB 百万行虚拟化与零截图因果几何 Linter。
  image:
    src: /kpui-icon.svg
    alt: KPUI icon
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/quickstart
    - theme: alt
      text: 架构总览
      link: /guide/what-is-kpui
    - theme: alt
      text: AI 编程指南
      link: /guide/ai-skill
    - theme: alt
      text: GitHub
      link: https://github.com/kongweiguang/kpui
features:
  - icon: ⚡
    title: 局部更新严格正比于视觉变化
    details: 64 KiB 分级分页槽池（SlotPagePool）+ LayoutDeps(u16) 几何依赖防火墙 + 驻留 RenderChunk，10,000 静态节点旁跑 240Hz 动画稳态 0 堆分配、0 无关重排。
  - icon: 📦
    title: Windows GPU 发行包 <= 2.5 MB
    details: 核心零 wgpu、零 naga、零 winit、零 tokio、零 serde、零捆绑 ICU 大字典；构建期离线编译 AOT .cso 着色器 + DirectWrite 原生共享塑形。
  - icon: 🤖
    title: 100% Agent-First 单态化设计
    details: 渲染树零 'a 生命周期传染、零嵌套泛型返回膨胀、零行级 Box<dyn Fn> 闭包；七阶段 PhaseGuard 相位锁从根源消灭运行时 RefCell 双借用崩溃。
  - icon: 📐
    title: 61 KiB 索引撑起 100 万变高行
    details: 256 行/块稀疏前缀和树 + DocPx(f64) 视口局部坐标投射 + 保留绘制命令平移重放，在 3200 万像素偏移处依然保持 0.0001px 亚像素稳定。
  - icon: 🧩
    title: 严格 SOLID 开闭原则与八大扩展点
    details: 封闭内核搭配八大公开策略/桥接契约（ComponentDriver、LayoutAlgorithm、CanvasPainter、RenderPass、SpecChunk 9 闸门插件沙箱），零侵入无限扩展。
  - icon: 🔍
    title: 零截图因果几何 Linter (KUI001-015)
    details: 内置 TestHost 确定性时钟、Incremental == FullRebuild 差分校验与 #[track_caller] 因果溯源，毫秒级抓出文本意外裁切与 0 面积热区。
---

<!-- @author kongweiguang -->

## 从你的目标开始

| 你的目标 | 推荐入口 |
| --- | --- |
| 理解 KPUI 为什么抛弃传统 GUI 语法糖、如何同时做到 240Hz 与 `<= 2.5 MB` | [架构总览与设计哲学](/guide/what-is-kpui) |
| 5 分钟跑通第一个零生命周期窗口、事务 `Store` 与 `SlotWriter` | [快速开始](/guide/quickstart) |
| 配置 Claude Code / Codex / Antigravity 一次写对 KPUI 代码并自检 | [AI Agent 编程指南](/guide/ai-skill) |
| 深入 32B 纯整型 `Slot`、四重 64 位句柄与防重入相位状态机 | [分页槽表与相位防重入状态机](/core/slot-and-state) |
| 掌握五阶段约束求解与百万行变高虚拟列表原理 | [五阶段约束布局与百万行虚拟化](/core/layout-and-virtualization) |
| 不改一行内核扩展自定义编辑器、终端、AOT 着色器或动态插件 | [八大开放扩展契约与 SOLID 规范](/extensions/overview) |
| 使用无头 `TestHost` 与 `KUI001–KUI015` 诊断码编写确定性 UI 测试 | [确定性 TestHost 与因果几何 Linter](/reference/testing-and-linter) |
