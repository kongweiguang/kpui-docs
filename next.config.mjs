// @author kongweiguang
import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX({
  macro: {
    include: ['src/lib/source.ts'],
  },
})

const basePath = process.env.KPUI_BASE_PATH ?? ''

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  trailingSlash: true,
  basePath,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  images: { unoptimized: true },
  reactStrictMode: true,
}

export default withMDX(config)
