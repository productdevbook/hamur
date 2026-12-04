import { defineTask } from "hamur/server"
import { loadPost } from "./tasks-plain-function.ts"

export default defineTask({
  description: "Print a post",
  run: (_: undefined, ctx) => ctx.log.info("post", loadPost("1")),
})
