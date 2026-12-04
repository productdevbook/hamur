import { defineServer } from "hamur/server"
import { onBeforeResponse, onRequest } from "./middleware.ts"

export { addPost, getPost, health } from "./posts.ts"

export default defineServer({
  middleware: [onRequest, onBeforeResponse],
})
