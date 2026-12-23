/** What the home page, the changelog, the benchmarks and the blog share. */
import type { ReactNode } from 'react'
import { Shell } from '../components/Shell'
import type { Chrome } from './chrome'
import './bakery.css'

export const WRAP = 'relative z-2 mx-auto max-w-360 px-[clamp(20px,5vw,72px)]'
export const MORE = 'inline-flex min-h-12 items-center self-start text-lg font-bold'

export function Page({
  t,
  page,
  path,
  children,
}: {
  t: Chrome
  page: 'home' | 'changelog' | 'benchmarks' | 'blog'
  /** The page's address without its language. */
  path: string
  children: ReactNode
}) {
  return (
    <Shell area={page} t={t} path={path}>
      <div className="bk" data-page={page}>
        {children}
      </div>
    </Shell>
  )
}

/** A title of the copy: `\n` is a line break. */
export function Lines({ text }: { text: string }) {
  return text.split('\n').map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line}
    </span>
  ))
}

/** A text of the copy: `**` makes its inside strong. */
export function Rich({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}
