import { param, read, useData } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getBenchmarks, listLangParams } from '#server'
import Benchmarks from '../../home/Benchmarks'
import type { Lang } from '../../home/lang'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listLangParams
export const reads = { page: read(getBenchmarks, { lang: param<Lang>('lang') }) }

export default function BenchmarksPage() {
  return <Benchmarks {...useData(reads).page} />
}
