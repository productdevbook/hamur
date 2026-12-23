/** What the changelog, the benchmarks and the blog share. */
import type { ReactNode } from 'react'
import { Shell } from '../components/Shell'
import type { Chrome } from './chrome'
import './bakery.css'

export { Lines, Rich } from './text'

export const WRAP = 'relative z-2 mx-auto max-w-360 px-[clamp(20px,5vw,72px)]'
export const MORE = 'inline-flex min-h-12 items-center self-start text-lg font-bold'

export function Page({
  t,
  page,
  path,
  children,
}: {
  t: Chrome
  page: 'changelog' | 'benchmarks' | 'blog'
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
