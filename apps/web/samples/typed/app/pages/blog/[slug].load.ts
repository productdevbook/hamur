import { getPost } from "#server"
import type { Route } from "./+types/[slug]"

export const load = (async ({ params, parent }) => {
  const blog = await parent()
  const post = await getPost({ id: params.slug })
  return { post, section: blog?.section }
}) satisfies Route.Load
