import { createError, type ReadContext } from "hamur/app"

export interface Post {
  title: string
}

export async function getPost({ id }: { id: string }, { signal, runtimeConfig }: ReadContext): Promise<Post> {
  const response = await fetch(`${runtimeConfig.public.apiBase}/posts/${encodeURIComponent(id)}`, { signal })
  if (!response.ok) throw createError({ status: response.status })
  return (await response.json()) as Post
}
