import type { Entries, Load } from "hamur/app"
import { getPost, listPosts } from "#server"

export const entries = (async () => (await listPosts()).map(({ id }) => ({ id }))) satisfies Entries
export const dynamicParams = false

export const load = (async ({ params }) => ({ post: await getPost({ id: params.id as string }) })) satisfies Load
