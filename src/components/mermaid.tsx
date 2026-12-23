// @author kongweiguang
'use client'

import { useEffect, useId, useState } from 'react'

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => {
      const mermaid = mod.default
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'dark',
        fontFamily:
          '"Segoe UI Variable Text", "Segoe UI", "Geist Variable", system-ui, "Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", sans-serif',
        themeVariables: {
          darkMode: true,
          background: '#0f1218',
          primaryColor: '#1b2230',
          primaryTextColor: '#e5e7eb',
          primaryBorderColor: '#60a5fa',
          secondaryColor: '#161b26',
          secondaryTextColor: '#cbd5e1',
          secondaryBorderColor: '#334155',
          tertiaryColor: '#11151d',
          lineColor: '#64748b',
          textColor: '#e5e7eb',
          mainBkg: '#171c26',
          nodeBorder: '#3b82f6',
          clusterBkg: '#11141b',
          clusterBorder: '#2a3242',
          edgeLabelBackground: '#0f1218',
        },
      })
      return mermaid
    })
  }
  return mermaidPromise
}

export function Mermaid({ chart }: { chart: string }) {
  const reactId = useId().replace(/[:]/g, '-')
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadMermaid()
      .then((mermaid) => mermaid.render(`kpui-mermaid-${reactId}`, chart))
      .then((result) => {
        if (!active) return
        setSvg(result.svg)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      active = false
    }
  }, [chart, reactId])

  if (error) {
    return (
      <pre className="my-5 overflow-x-auto rounded-xl border border-fd-border bg-[#0f1218] p-4 text-xs text-fd-muted-foreground">
        <code>{chart}</code>
      </pre>
    )
  }

  return (
    <div className="my-5 overflow-x-auto rounded-xl border border-fd-border bg-[#0f1218] p-5">
      {svg ? (
        <div
          className="flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="flex h-24 items-center justify-center text-xs text-fd-muted-foreground">
          Rendering diagram...
        </div>
      )}
    </div>
  )
}
