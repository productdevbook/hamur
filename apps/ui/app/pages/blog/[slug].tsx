import { param, read, useData } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getPost, listPostParams } from '#server'
import Post from '../../home/Post'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listPostParams
export const reads = { page: read(getPost, { lang: 'en', slug: param('slug') }) }

export default function PostPage() {
  return <Post {...useData(reads).page} />
}
