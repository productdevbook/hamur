import { param, read, useData } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getBlog, listLangParams } from '#server'
import Blog from '../../../home/Blog'
import type { Lang } from '../../../home/lang'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listLangParams
export const reads = { page: read(getBlog, { lang: param<Lang>('lang') }) }

export default function BlogPage() {
  return <Blog {...useData(reads).page} />
}
