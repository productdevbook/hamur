import { listPosts } from "#server"

export const load = async () => ({ titles: await listPosts() })
