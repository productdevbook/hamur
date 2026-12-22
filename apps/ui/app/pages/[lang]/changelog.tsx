import { param, read, useData } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getChangelog, listLangParams } from '#server'
import Changelog from '../../home/Changelog'
import type { Lang } from '../../home/lang'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listLangParams
export const reads = { page: read(getChangelog, { lang: param<Lang>('lang') }) }

export default function ChangelogPage() {
  return <Changelog {...useData(reads).page} />
}
