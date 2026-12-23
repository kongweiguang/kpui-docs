// @author kongweiguang
import type { ReactNode } from 'react'
import { DocsLayout } from 'fumadocs-ui/layouts/spacious'
import { Languages, Sparkles } from 'lucide-react'
import { GitHubIcon } from '@/components/github-icon'
import { BASE_PATH, source } from '@/lib/source'

export default function EnLayout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout
      tree={source.getPageTree('en')}
      nav={{
        title: (
          <span className="flex items-center gap-2 font-semibold tracking-tight">
            <img src={`${BASE_PATH}/kpui-icon.svg`} alt="KPUI" className="size-5 rounded-sm" />
            <span>KPUI Docs</span>
          </span>
        ),
        url: '/en/',
      }}
      links={[
        {
          icon: <Languages />,
          text: '简体中文',
          url: '/',
        },
        {
          icon: <Sparkles />,
          text: 'AI Skill',
          url: '/en/start/ai-workflow/',
        },
        {
          icon: <GitHubIcon />,
          text: 'GitHub',
          url: 'https://github.com/kongweiguang/kpui',
          external: true,
        },
      ]}
    >
      {children}
    </DocsLayout>
  )
}
