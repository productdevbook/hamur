import { read, useData } from '@hamur/adapter-react'
import { getBlog } from '#server'
import Blog from '../../home/Blog'

export const reads = { page: read(getBlog, { lang: 'en' }) }

export default function BlogPage() {
  return <Blog {...useData(reads).page} />
}
