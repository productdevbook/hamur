import { defineServer } from "hamur/server"
import { admin, session } from "./middleware.ts"

export { getPost, listSlugs } from "./blog.ts"
export { like } from "./like.ts"
export { rss } from "./rss.ts"

export default defineServer({
  middleware: [session, { route: "/admin/**", handler: admin }],
})
