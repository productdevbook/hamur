import { param, read, useData } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getPost, listLangPostParams } from '#server'
import Post from '../../../home/Post'
import type { Lang } from '../../../home/lang'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listLangPostParams
export const reads = { page: read(getPost, { lang: param<Lang>('lang'), slug: param('slug') }) }

export default function PostPage() {
  return <Post {...useData(reads).page} />
}
