import type { Load } from 'hamur/app'
import { BLOG_LEAD, type PostMeta, type Share } from '../../lib/blog'
import { loadPosts } from '../../lib/blog-posts'

export const searchKeys = []

export const load = (async (): Promise<{ posts: PostMeta[]; share: Share }> => ({
  posts: await loadPosts(),
  share: { title: 'Blog', text: BLOG_LEAD },
})) satisfies Load
