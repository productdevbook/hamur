import { notFound, type Entries, type Load } from 'hamur/app'
import { postData } from '../../home/load'
import { postImage } from '../../lib/blog'
import { loadPost, loadPosts } from '../../lib/blog-posts'

export const searchKeys = []

export const entries = (async () =>
  (await loadPosts()).map(({ slug }) => ({ slug }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) => {
  const post = await loadPost(String(params.slug))
  if (!post) notFound('No such post')
  return postData('en', post, postImage(post.slug))
}) satisfies Load
