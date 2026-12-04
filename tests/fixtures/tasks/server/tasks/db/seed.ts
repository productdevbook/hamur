import { defineTask } from "hamur/server"

let runs = 0

export default defineTask({
  description: "Insert demo rows",
  async run(payload: { count: number } | undefined, ctx) {
    const run = ++runs
    await new Promise((resolve) => setTimeout(resolve, 20))
    return { task: ctx.name, count: payload?.count ?? 10, run }
  },
})
