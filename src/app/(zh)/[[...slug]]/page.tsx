// @author kongweiguang
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/spacious/page'
import { BASE_PATH, source } from '@/lib/source'
import { getMDXComponents } from '@/mdx-components'

export default async function ZhDocPage(props: {
  params: Promise<{ slug?: string[] }>
}) {
  const params = await props.params
  const slug = params.slug && params.slug.length > 0 ? params.slug : []
  const page = source.getPage(slug, 'zh')
  if (!page) notFound()

  const MDX = page.data.body
  const isHome = slug.length === 0
  const rawUrl = isHome ? `${BASE_PATH}/llms.txt` : `${BASE_PATH}/raw/zh/${slug.join('/')}.md`

  return (
    <DocsPage
      toc={isHome ? [] : page.data.toc}
      full={isHome}
      tableOfContent={{
        style: 'clerk',
        enabled: !isHome,
      }}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      {!isHome && (
        <div className="mb-6 flex flex-row items-center gap-2 border-b border-fd-border pb-4">
          <MarkdownCopyButton markdownUrl={rawUrl} />
          <ViewOptionsPopover
            markdownUrl={rawUrl}
            githubUrl={`https://github.com/kongweiguang/kpui-docs/blob/main/docs/${slug.join('/')}.md`}
          />
        </div>
      )}
      <DocsBody>
        <MDX components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  )
}

export async function generateStaticParams() {
  return source.getPages('zh').map((page) => ({ slug: page.slugs }))
}

export async function generateMetadata(props: {
  params: Promise<{ slug?: string[] }>
}): Promise<Metadata> {
  const params = await props.params
  const slug = params.slug && params.slug.length > 0 ? params.slug : []
  const page = source.getPage(slug, 'zh')
  if (!page) notFound()

  return {
    title: slug.length === 0 ? 'KPUI 文档' : `${page.data.title} · KPUI 文档`,
    description: page.data.description,
  }
}
