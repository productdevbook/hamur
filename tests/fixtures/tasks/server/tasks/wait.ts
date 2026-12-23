import { defineTask } from "hamur/server"

export default defineTask({
  description: "Finish the request when the server starts draining",
  run(_: undefined, ctx) {
    return new Promise<string>((resolve) => {
      ctx.signal.addEventListener("abort", () => resolve("draining"), { once: true })
      ctx.log.info("waiting for drain")
    })
  },
})
