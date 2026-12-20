import type { Entries, Load } from 'hamur/app'
import { PREFIXED, type Lang } from '../../../home/lang'
import { blogData } from '../../../home/load'
import { loadSliced } from '../../../lib/blog-posts'

export const searchKeys = []

export const entries = (() => PREFIXED.map((lang) => ({ lang }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) =>
  blogData(params.lang as Lang, await loadSliced())) satisfies Load
