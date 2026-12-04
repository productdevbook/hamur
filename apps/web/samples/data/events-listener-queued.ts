import { defineListener } from "hamur/server"

declare function sendWelcome(userId: string): Promise<void>

export default defineListener({
  on: "user.registered",
  queue: true,
  async run({ userId }: { userId: string }, ctx) {
    ctx.log.info("sending the welcome mail", { userId })
    await sendWelcome(userId)
  },
})
