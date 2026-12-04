import type { Load } from "hamur/app"
import { listPosts } from "../../shared/posts.ts"

export const load = (() => listPosts()) satisfies Load
