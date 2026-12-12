import { notFound, type Entries, type Load } from 'hamur/app'
import { postImage, type Post, type Share } from '../../lib/blog'
import { loadPost, loadPosts } from '../../lib/blog-posts'

export const searchKeys = []

export const entries = (async () =>
  (await loadPosts()).map((post) => ({ slug: post.slug }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }): Promise<Post & { share: Share }> => {
  const post = await loadPost(String(params.slug))
  if (!post) notFound('No such post')
  return {
    ...post,
    share: {
      title: post.title,
      text: post.description,
      image: postImage(post.slug),
      article: { published: post.date, author: post.author, tags: post.tags },
    },
  }
}) satisfies Load
