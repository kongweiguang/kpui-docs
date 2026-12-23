// @author kongweiguang
import { createElement } from 'react'
import { defineDocs } from 'fumadocs-mdx/macro'
import { loader } from 'fumadocs-core/source'
import { icons } from 'lucide-react'
import { i18n } from './i18n'

const docs = defineDocs({
  dir: 'content/docs',
  docs: { async: false },
})

export const source = loader({
  baseUrl: '/',
  i18n,
  source: docs.toFumadocsSource(),
  icon(iconName) {
    if (!iconName) return
    const Icon = icons[iconName as keyof typeof icons]
    if (Icon) return createElement(Icon, { className: 'size-4 shrink-0' })
  },
})

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
