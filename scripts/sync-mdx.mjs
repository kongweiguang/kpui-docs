// @author kongweiguang
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DOCS_SRC = path.join(ROOT, 'docs')
const CONTENT_OUT = path.join(ROOT, 'content', 'docs')
const PUBLIC_OUT = path.join(ROOT, 'public')

const SECTIONS = [
  {
    dir: 'start',
    zh: '开始使用',
    en: 'Getting Started',
    icon: 'Compass',
    pages: [
      { slug: 'overview', zh: '什么是 KPUI', en: 'What is KPUI', icon: 'Layers' },
      { slug: 'quickstart', zh: '快速开始', en: 'Quickstart', icon: 'Rocket' },
      { slug: 'concepts', zh: '核心概念', en: 'Core Concepts', icon: 'Cpu' },
      { slug: 'ai-workflow', zh: 'AI 编程工作流', en: 'AI Workflow', icon: 'Bot' },
    ],
  },
  {
    dir: 'ui',
    zh: '构建界面',
    en: 'Building UI',
    icon: 'LayoutGrid',
    pages: [
      { slug: 'views-and-state', zh: '视图、事件与状态', en: 'Views, Events & State', icon: 'Activity' },
      { slug: 'styling-and-themes', zh: '样式与主题系统', en: 'Styling & Themes', icon: 'Palette' },
      { slug: 'layout-and-lists', zh: '布局与虚拟列表', en: 'Layout & Virtual Lists', icon: 'LayoutGrid' },
      { slug: 'text-input-and-ime', zh: '文本排版与中文输入法', en: 'Text Layout & IME', icon: 'Type' },
    ],
  },
  {
    dir: 'components',
    zh: '组件与扩展',
    en: 'Components & Extensions',
    icon: 'Puzzle',
    pages: [
      { slug: 'kit-controls', zh: '内置桌面控件', en: 'Built-in Controls', icon: 'Blocks' },
      { slug: 'headless-and-interaction', zh: '无样式底座与交互', en: 'Headless & Interaction', icon: 'Keyboard' },
      { slug: 'dock-data-canvas', zh: '分屏、树表与矢量画布', en: 'Dock, Data & Canvas', icon: 'PanelLeft' },
      { slug: 'extensibility-and-plugins', zh: '自定义扩展与插件沙箱', en: 'Extensions & Plugins', icon: 'ShieldCheck' },
    ],
  },
  {
    dir: 'reference',
    zh: '测试与参考',
    en: 'Testing & Reference',
    icon: 'BookOpen',
    pages: [
      { slug: 'testing-and-diagnostics', zh: '无头测试与诊断码', en: 'Testing & Diagnostics', icon: 'TestTube2' },
      { slug: 'rendering-and-performance', zh: '渲染后端与性能基准', en: 'Rendering & Performance', icon: 'Gauge' },
      { slug: 'architecture-and-crates', zh: '架构分层与模块清单', en: 'Architecture & Crates', icon: 'Package' },
      { slug: 'changelog', zh: '版本与路线图', en: 'Releases & Roadmap', icon: 'History' },
    ],
  },
]

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function resetDir(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
  ensureDir(dir)
}

function yamlStr(s) {
  return JSON.stringify(String(s || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim())
}

function stripMd(text) {
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim()
}

function parseSource(raw) {
  let content = raw.replace(/\r\n/g, '\n')
  content = content.replace(/^---\n[\s\S]*?\n---\n*/, '')
  content = content.replace(/^(?:\s*<!--[\s\S]*?-->\s*)+/, '')

  const lines = content.split('\n')
  let title = 'KPUI'
  let h1Index = -1
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^#\s+(.+)$/)
    if (m) {
      title = stripMd(m[1])
      h1Index = i
      break
    }
  }
  const bodyLines = h1Index >= 0 ? lines.slice(h1Index + 1) : lines
  let description = ''
  for (const line of bodyLines) {
    const t = line.trim()
    if (!t || t.startsWith('#') || t.startsWith(':::') || t.startsWith('```') || t.startsWith('|') || t.startsWith('-') || t.startsWith('>') || t.startsWith('<!--')) {
      continue
    }
    description = stripMd(t).slice(0, 140)
    break
  }
  return { title, description: description || title, body: bodyLines.join('\n').trimStart() }
}

function transformFencesAndBody(text, locale) {
  const lines = text.split('\n')
  const out = []
  let inFence = false
  let fenceMarker = ''
  let fenceLang = ''
  let fenceBuf = []
  let proseBuf = []
  const calloutStack = []

  const flushProse = () => {
    if (proseBuf.length === 0) return
    let seg = proseBuf.join('\n')
    proseBuf = []
    seg = seg.replace(/<!--[\s\S]*?-->/g, '')
    // Rewrite internal links cleanly with trailing slash
    seg = seg.replace(
      /\]\(\/(start|ui|components|reference)\/([^)#\s]+?)(\/?)(#[^)\s]*)?\)/g,
      (_, s, p, _sl, hash = '') => (locale === 'en' ? `](/en/${s}/${p}/${hash})` : `](/${s}/${p}/${hash})`),
    )
    seg = seg.replace(
      /\]\(\/en\/(start|ui|components|reference)\/([^)#\s]+?)(\/?)(#[^)\s]*)?\)/g,
      (_, s, p, _sl, hash = '') => `](/en/${s}/${p}/${hash})`,
    )
    // Protect inline code spans
    const codeTokens = []
    seg = seg.replace(/(`+)([^`]*?)\1/g, (m) => `\u0000CODE${codeTokens.push(m) - 1}\u0000`)
    // Protect emitted JSX tags
    const tagTokens = []
    seg = seg.replace(/<\/?(?:Callout|Cards|Card|Mermaid|Tabs|Tab)(?:\s[^>]*)?\/?>/g, (m) => `\u0000TAG${tagTokens.push(m) - 1}\u0000`)
    // Escape bare < and { } for MDX safety
    seg = seg.replace(/<(?!\/?(?:Callout|Cards|Card|Mermaid|Tabs|Tab)\b)/g, '&lt;')
    seg = seg.replace(/\{/g, '\\{').replace(/\}/g, '\\}')
    seg = seg.replace(/\u0000TAG(\d+)\u0000/g, (_, i) => tagTokens[Number(i)])
    seg = seg.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeTokens[Number(i)])
    out.push(seg)
  }

  for (const line of lines) {
    const fm = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/)
    if (!inFence && fm) {
      flushProse()
      inFence = true
      fenceMarker = fm[2][0].repeat(fm[2].length)
      fenceLang = fm[3].trim()
      fenceBuf = []
      continue
    }
    if (inFence) {
      if (line.trim().startsWith(fenceMarker) && line.trim().length === fenceMarker.length) {
        if (fenceLang === 'mermaid') {
          const chart = fenceBuf.join('\n').trim()
          out.push(`<Mermaid chart={${JSON.stringify(chart)}} />`)
        } else {
          const normLang = /^rust[, ]/.test(fenceLang) ? 'rust' : fenceLang
          out.push(`${fenceMarker}${normLang}`)
          out.push(...fenceBuf)
          out.push(fenceMarker)
        }
        inFence = false
        fenceBuf = []
      } else {
        fenceBuf.push(line)
      }
      continue
    }

    const open = line.match(/^:::\s*(info|tip|warning|danger|note|details)\s*(.*)$/i)
    if (open) {
      flushProse()
      const kind = open[1].toLowerCase()
      const cleanTitle = stripMd(open[2].trim())
      const map = { info: 'info', note: 'info', tip: 'idea', warning: 'warn', danger: 'error', details: 'info' }
      const typeAttr = map[kind] || 'info'
      const titleAttr = cleanTitle ? ` title=${JSON.stringify(cleanTitle)}` : ''
      out.push(`<Callout type="${typeAttr}"${titleAttr}>`)
      calloutStack.push('</Callout>')
      continue
    }
    if (line.trim() === ':::' && calloutStack.length > 0) {
      flushProse()
      out.push(calloutStack.pop())
      continue
    }
    proseBuf.push(line)
  }
  flushProse()
  while (calloutStack.length > 0) out.push(calloutStack.pop())
  return out.join('\n')
}

function buildHomeMdx(locale) {
  if (locale === 'zh') {
    return `---
title: KPUI 文档
description: 轻量、极速、为桌面软件与 AI 协作而生的 Rust 原生 UI 框架。
icon: BookOpen
---

<Cards>
  <Card
    icon={<Compass className="size-4 text-sky-400" />}
    title="开始使用"
    description="5 分钟跑通首个桌面窗口，理解 KPUI 的视图声明、稳定键与 AI 编程工作流。"
    href="/start/quickstart/"
  />
  <Card
    icon={<LayoutGrid className="size-4 text-indigo-400" />}
    title="构建界面"
    description="掌握状态更新、主题系统、Flex 布局、百万行虚拟列表与中文输入法。"
    href="/ui/views-and-state/"
  />
  <Card
    icon={<Puzzle className="size-4 text-emerald-400" />}
    title="组件与扩展"
    description="直接使用内置桌面控件、无样式交互底座、分屏树表画布与安全插件。"
    href="/components/kit-controls/"
  />
  <Card
    icon={<Gauge className="size-4 text-amber-400" />}
    title="测试与参考"
    description="确定性无头测试、KUI001–KUI025 诊断码、双渲染后端性能与完整模块清单。"
    href="/reference/testing-and-diagnostics/"
  />
</Cards>

<Callout type="info" title="为什么选择 KPUI？">
  直接面向原生 **Direct3D 11 + DirectComposition**（并内置纯 CPU 光栅后端），核心零 \`wgpu\` / \`naga\` / \`winit\` / \`tokio\` / \`serde\`。示例可执行文件剥离后约 **260 KB**，10,000 节点温态交互零堆分配、\`p95 = 0.2 us\`。
</Callout>

<Cards>
  <Card
    icon={<Rocket className="size-4" />}
    title="快速跑通计数器应用"
    description="克隆仓库运行 hello_counter，或在你的 Cargo 项目中直接引入。"
    href="/start/quickstart/"
  />
  <Card
    icon={<Blocks className="size-4" />}
    title="开箱即用的桌面控件"
    description="Button、TextInput、SearchInput、DropdownSelect、Menu、Modal 与 Toast。"
    href="/components/kit-controls/"
  />
  <Card
    icon={<PanelLeft className="size-4" />}
    title="分屏、数据表与矢量画布"
    description="按需引入 kpui_dock、kpui_data 与 kpui_canvas，零冗余体积开销。"
    href="/components/dock-data-canvas/"
  />
  <Card
    icon={<Bot className="size-4" />}
    title="安装 KPUI Agent Skill"
    description="搭配 skills/kpui/SKILL.md 与 kpui_mcp，让 AI 写完界面直接自检。"
    href="/start/ai-workflow/"
  />
</Cards>
`
  }

  return `---
title: KPUI Docs
description: Lightweight, ultra-fast native Rust UI framework designed for desktop apps and AI-assisted development.
icon: BookOpen
---

<Cards>
  <Card
    icon={<Compass className="size-4 text-sky-400" />}
    title="Getting Started"
    description="Run your first native window in minutes and learn KPUI's views, stable keys, and AI workflow."
    href="/en/start/quickstart/"
  />
  <Card
    icon={<LayoutGrid className="size-4 text-indigo-400" />}
    title="Building UI"
    description="State updates, flyweight theming, flex layout, virtual lists, and CJK IME text input."
    href="/en/ui/views-and-state/"
  />
  <Card
    icon={<Puzzle className="size-4 text-emerald-400" />}
    title="Components & Extensions"
    description="Built-in desktop controls, headless behaviors, dock/data/canvas families, and sandboxed plugins."
    href="/en/components/kit-controls/"
  />
  <Card
    icon={<Gauge className="size-4 text-amber-400" />}
    title="Testing & Reference"
    description="Deterministic headless testing, KUI001–KUI025 diagnostics, GPU/CPU backends, and crate reference."
    href="/en/reference/testing-and-diagnostics/"
  />
</Cards>

<Callout type="info" title="Why KPUI?">
  Built directly on native **Direct3D 11 + DirectComposition** (plus a built-in CPU rasterizer) with zero \`wgpu\`, \`naga\`, \`winit\`, \`tokio\`, or \`serde\` in the core. The stripped benchmark binary measures ~**260 KB** with zero warm allocations and \`p95 = 0.2 us\` beside 10,000 nodes.
</Callout>

<Cards>
  <Card
    icon={<Rocket className="size-4" />}
    title="Run hello_counter"
    description="Clone and launch your first headless or native Windows app in seconds."
    href="/en/start/quickstart/"
  />
  <Card
    icon={<Blocks className="size-4" />}
    title="Built-in Desktop Controls"
    description="Button, TextInput, SearchInput, DropdownSelect, Menu, Modal, and Toast."
    href="/en/components/kit-controls/"
  />
  <Card
    icon={<PanelLeft className="size-4" />}
    title="Dock, Data & Canvas"
    description="Opt-in kpui_dock, kpui_data, and kpui_canvas crates with zero unused overhead."
    href="/en/components/dock-data-canvas/"
  />
  <Card
    icon={<Bot className="size-4" />}
    title="Install the KPUI Agent Skill"
    description="Pair skills/kpui/SKILL.md with kpui_mcp for closed-loop UI authoring."
    href="/en/start/ai-workflow/"
  />
</Cards>
`
}

// 1. Reset generated output folders
resetDir(CONTENT_OUT)
ensureDir(PUBLIC_OUT)
resetDir(path.join(PUBLIC_OUT, 'raw'))

// 2. Copy public static assets and downloadable Agent Skill bundle
for (const asset of ['kpui-icon.svg']) {
  const src = path.join(DOCS_SRC, 'public', asset)
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(PUBLIC_OUT, asset))
  }
}
const staleLlms = path.join(PUBLIC_OUT, 'llms.txt')
if (fs.existsSync(staleLlms)) {
  fs.rmSync(staleLlms, { force: true })
}
const skillSrc = path.join(ROOT, 'skills', 'kpui', 'SKILL.md')
if (fs.existsSync(skillSrc)) {
  fs.copyFileSync(skillSrc, path.join(PUBLIC_OUT, 'SKILL.md'))
}
const skillRefsSrc = path.join(ROOT, 'skills', 'kpui', 'references')
const skillRefsOut = path.join(PUBLIC_OUT, 'references')
resetDir(skillRefsOut)
if (fs.existsSync(skillRefsSrc)) {
  for (const entry of fs.readdirSync(skillRefsSrc)) {
    if (entry.endsWith('.md')) {
      fs.copyFileSync(path.join(skillRefsSrc, entry), path.join(skillRefsOut, entry))
    }
  }
}

// 3. Sync both locales (zh & en)
let syncedCount = 0
for (const locale of ['zh', 'en']) {
  const srcBase = locale === 'zh' ? DOCS_SRC : path.join(DOCS_SRC, 'en')
  const outBase = path.join(CONTENT_OUT, locale)
  ensureDir(outBase)

  // Write home page
  fs.writeFileSync(path.join(outBase, 'index.mdx'), buildHomeMdx(locale), 'utf8')

  const rootPages = ['index']
  for (const sec of SECTIONS) {
    rootPages.push(`---${locale === 'zh' ? sec.zh : sec.en}---`)
    for (const p of sec.pages) {
      const srcFile = path.join(srcBase, sec.dir, `${p.slug}.md`)
      if (!fs.existsSync(srcFile)) {
        throw new Error(`Missing source markdown file: ${srcFile}`)
      }
      const raw = fs.readFileSync(srcFile, 'utf8')
      const { title, description, body } = parseSource(raw)
      const mdxBody = transformFencesAndBody(body, locale)
      const mdxOut = path.join(outBase, sec.dir, `${p.slug}.mdx`)
      ensureDir(path.dirname(mdxOut))
      fs.writeFileSync(
        mdxOut,
        `---\ntitle: ${yamlStr(title)}\ndescription: ${yamlStr(description)}\nicon: ${yamlStr(p.icon)}\n---\n\n${mdxBody}\n`,
        'utf8',
      )

      const rawOut = path.join(PUBLIC_OUT, 'raw', locale, sec.dir, `${p.slug}.md`)
      ensureDir(path.dirname(rawOut))
      fs.writeFileSync(rawOut, raw, 'utf8')

      rootPages.push(`${sec.dir}/${p.slug}`)
      syncedCount++
    }
  }

  fs.writeFileSync(
    path.join(outBase, 'meta.json'),
    JSON.stringify(
      {
        title: locale === 'zh' ? 'KPUI 文档' : 'KPUI Docs',
        pages: rootPages,
      },
      null,
      2,
    ),
    'utf8',
  )
}

console.log(`Synced ${syncedCount} markdown pages (zh + en) and public assets into Fumadocs.`)
