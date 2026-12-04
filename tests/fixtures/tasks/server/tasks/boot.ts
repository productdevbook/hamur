import { defineTask } from "hamur/server"

export default defineTask({
  description: "Runs at server start",
  run: (_: undefined, ctx) => ctx.log.info("boot"),
})
