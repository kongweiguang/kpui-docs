// @author kongweiguang
import { defineConfig } from 'vitepress'

const kpuiRepo = 'https://github.com/kongweiguang/kpui'
const kodeRepo = 'https://github.com/kongweiguang/kode'

export default defineConfig({
  base: '/kpui-docs/',
  title: 'KPUI',
  description: 'KPUI — 新一代超高性能、极小体积（<= 2.5 MB）、Agent-First Rust 原生 UI 框架',
  appearance: 'dark',
  lastUpdated: true,
  cleanUrls: true,
  ignoreDeadLinks: false,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/kpui-docs/kpui-icon.svg' }],
  ],
  markdown: {
    lineNumbers: true,
    theme: {
      light: 'github-light',
      dark: 'github-dark',
    },
  },
  themeConfig: {
    logo: '/kpui-icon.svg',
    outline: [2, 3],
    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: { buttonText: '搜索文档...', buttonAriaLabel: '搜索文档' },
              modal: {
                noResultsText: '没有找到相关结果',
                resetButtonTitle: '清除查询条件',
                footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
              },
            },
          },
          en: {
            translations: {
              button: { buttonText: 'Search docs...', buttonAriaLabel: 'Search documentation' },
              modal: {
                noResultsText: 'No results found',
                resetButtonTitle: 'Clear search',
                footer: { selectText: 'to select', navigateText: 'to navigate', closeText: 'to close' },
              },
            },
          },
        },
      },
    },
  },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      link: '/',
      title: 'KPUI 文档',
      description: 'KPUI 官方中文文档：超高性能、<= 2.5 MB 极小体积、Agent-First Rust 原生桌面 UI 框架。',
      themeConfig: {
        outlineTitle: '在此页面',
        returnToTopLabel: '回到顶部',
        sidebarMenuLabel: '菜单',
        darkModeSwitchLabel: '主题',
        lastUpdated: { text: '最后更新于' },
        docFooter: { prev: '上一页', next: '下一页' },
        nav: [
          { text: '入门指南', link: '/guide/quickstart' },
          { text: '核心构件', link: '/core/slot-and-state' },
          { text: '开闭扩展', link: '/extensions/overview' },
          { text: '测试与生产', link: '/reference/testing-and-linter' },
          { text: 'Kode 工作台', link: kodeRepo },
          { text: 'GitHub', link: kpuiRepo },
        ],
        sidebar: [
          {
            text: '入门指南',
            items: [
              { text: '架构总览与设计哲学', link: '/guide/what-is-kpui' },
              { text: '快速开始', link: '/guide/quickstart' },
              { text: '心智模型：身份对账与相位机', link: '/guide/mental-model' },
              { text: 'AI Agent 编程指南', link: '/guide/ai-skill' },
            ],
          },
          {
            text: '核心构件',
            items: [
              { text: '分页槽表与相位防重入状态机', link: '/core/slot-and-state' },
              { text: '五阶段约束布局与百万行虚拟化', link: '/core/layout-and-virtualization' },
              { text: '双轨字体排版与中文 IME 会话', link: '/core/text-and-ime' },
              { text: '驻留场景、D3D11 AOT 与 SIMD CPU', link: '/core/scene-and-rendering' },
            ],
          },
          {
            text: '开闭扩展与设计模式',
            items: [
              { text: '八大开放扩展家族与 SOLID 规范', link: '/extensions/overview' },
              { text: '样式层、无样式底座与主题套件', link: '/extensions/headless-base-and-kit' },
              { text: '矢量画布、AOT 着色器与外部图层', link: '/extensions/custom-canvas-and-shaders' },
              { text: 'SpecChunk v1 插件沙箱与宿主校验', link: '/extensions/plugin-sandbox' },
            ],
          },
          {
            text: '测试与生产参考',
            items: [
              { text: '确定性 TestHost 与因果几何 Linter', link: '/reference/testing-and-linter' },
              { text: '体积预算、堆账本与压测门禁', link: '/reference/binary-size-and-perf' },
              { text: '模块矩阵、Feature 与版本演进', link: '/reference/crates-and-features' },
              { text: '变更日志与版本规范', link: '/reference/changelog' },
            ],
          },
        ],
      },
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      title: 'KPUI Docs',
      description: 'Official KPUI documentation: ultra-high-performance, <= 2.5 MB binary, Agent-First native Rust UI framework.',
      themeConfig: {
        outlineTitle: 'On this page',
        returnToTopLabel: 'Back to top',
        sidebarMenuLabel: 'Menu',
        darkModeSwitchLabel: 'Appearance',
        lastUpdated: { text: 'Last updated' },
        docFooter: { prev: 'Previous page', next: 'Next page' },
        nav: [
          { text: 'Guide', link: '/en/guide/quickstart' },
          { text: 'Core', link: '/en/core/slot-and-state' },
          { text: 'Extensions', link: '/en/extensions/overview' },
          { text: 'Reference', link: '/en/reference/testing-and-linter' },
          { text: 'Kode Workbench', link: kodeRepo },
          { text: 'GitHub', link: kpuiRepo },
        ],
        sidebar: [
          {
            text: 'Guide',
            items: [
              { text: 'Architecture & Philosophy', link: '/en/guide/what-is-kpui' },
              { text: 'Quickstart', link: '/en/guide/quickstart' },
              { text: 'Mental Model: Identity & Phases', link: '/en/guide/mental-model' },
              { text: 'AI Agent Authoring Guide', link: '/en/guide/ai-skill' },
            ],
          },
          {
            text: 'Core Engine',
            items: [
              { text: 'Paged Slots & Phase-Guarded State', link: '/en/core/slot-and-state' },
              { text: '5-Pass Layout & Dynamic Virtualization', link: '/en/core/layout-and-virtualization' },
              { text: 'Dual-Profile Text & CJK IME', link: '/en/core/text-and-ime' },
              { text: 'Retained Scene, D3D11 AOT & CPU', link: '/en/core/scene-and-rendering' },
            ],
          },
          {
            text: 'Extensibility & Patterns',
            items: [
              { text: 'Eight Open Extension Families', link: '/en/extensions/overview' },
              { text: 'Style Layer, Headless Base & Kit', link: '/en/extensions/headless-base-and-kit' },
              { text: 'Custom Canvas, Shaders & Surfaces', link: '/en/extensions/custom-canvas-and-shaders' },
              { text: 'SpecChunk v1 Plugin Sandbox', link: '/en/extensions/plugin-sandbox' },
            ],
          },
          {
            text: 'Testing & Reference',
            items: [
              { text: 'Deterministic TestHost & Geo Linter', link: '/en/reference/testing-and-linter' },
              { text: 'Binary Size, Heap & Bench CLI', link: '/en/reference/binary-size-and-perf' },
              { text: 'Crate Matrix & Feature Flags', link: '/en/reference/crates-and-features' },
              { text: 'Changelog & Versioning', link: '/en/reference/changelog' },
            ],
          },
        ],
      },
    },
  },
})
