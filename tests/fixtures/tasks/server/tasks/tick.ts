import { defineTask } from "hamur/server"

export default defineTask({
  description: "Runs every minute",
  run: (_: undefined, ctx) => ctx.log.info("tick", { scheduledTime: ctx.scheduledTime, cron: ctx.cron }),
})
