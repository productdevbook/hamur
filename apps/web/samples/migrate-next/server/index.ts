import { defineServer } from "hamur/server"
import { legacy } from "./legacy.ts"

export { hello, webhook } from "./hello.ts"
export { listPosts } from "./list.ts"
export { getPost } from "./posts.ts"
export { subscribe } from "./subscribe.ts"

export default defineServer({
  middleware: [legacy],
})
