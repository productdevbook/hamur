import { defineServer } from "hamur/server"
import { admin, session, timing } from "./middleware.ts"

export { feed, getPost, removePost } from "./posts.ts"

export default defineServer({
  middleware: [timing, session, { route: "/admin/**", handler: admin }],
})
