import type { Load } from 'hamur/app'
import { blogData } from '../../home/load'
import { loadSliced } from '../../lib/blog-posts'

export const searchKeys = []

export const load = (async () =>
  blogData('en', await loadSliced())) satisfies Load
