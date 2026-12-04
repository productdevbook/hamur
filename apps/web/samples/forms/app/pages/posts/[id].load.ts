import type { Load } from "hamur/app"
import { getPost } from "#server"

export const load = (async ({ params, prime }) => {
  const id = params.id as string
  prime(getPost, { id }, await getPost({ id }))
  return {}
}) satisfies Load
