import { param, read, useData } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getHome, listLangParams } from '#server'
import Home from '../../home/Home'
import type { Lang } from '../../home/lang'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listLangParams
export const reads = { page: read(getHome, { lang: param<Lang>('lang') }) }

export default function HomePage() {
  return <Home {...useData(reads).page} />
}
