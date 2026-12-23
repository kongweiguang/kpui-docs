// @author kongweiguang
import type { ReactNode } from 'react'
import { RootProvider } from 'fumadocs-ui/provider/next'
import { BASE_PATH } from '@/lib/source'
import './global.css'

export const metadata = {
  title: 'KPUI Docs',
  description: 'Official documentation for KPUI — high-performance native Rust UI framework.',
  icons: { icon: `${BASE_PATH}/kpui-icon.svg` },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider
          theme={{ defaultTheme: 'dark', enableSystem: false }}
          search={{
            options: {
              type: 'static',
              api: `${BASE_PATH}/api/search/`,
            },
          }}
        >
          {children}
        </RootProvider>
      </body>
    </html>
  )
}
