// @author kongweiguang
import defaultMdxComponents from 'fumadocs-ui/mdx'
import { Callout } from 'fumadocs-ui/components/callout'
import { Card, Cards } from 'fumadocs-ui/components/card'
import { Tab, Tabs } from 'fumadocs-ui/components/tabs'
import type { MDXComponents } from 'mdx/types'
import {
  Activity,
  Blocks,
  BookOpen,
  Bot,
  Boxes,
  Compass,
  Cpu,
  Gauge,
  History,
  Keyboard,
  Layers,
  LayoutGrid,
  Package,
  Palette,
  PanelLeft,
  PenTool,
  Puzzle,
  Rocket,
  ShieldCheck,
  Sparkles,
  Terminal,
  TestTube2,
  Type,
  Wand2,
} from 'lucide-react'
import { Mermaid } from '@/components/mermaid'

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    Callout,
    Card,
    Cards,
    Tab,
    Tabs,
    Mermaid,
    Activity,
    Blocks,
    BookOpen,
    Bot,
    Boxes,
    Compass,
    Cpu,
    Gauge,
    History,
    Keyboard,
    Layers,
    LayoutGrid,
    Package,
    Palette,
    PanelLeft,
    PenTool,
    Puzzle,
    Rocket,
    ShieldCheck,
    Sparkles,
    Terminal,
    TestTube2,
    Type,
    Wand2,
    ...components,
  }
}
