import { defineTask } from "hamur/server"
import { sendQueued, unpackMail, type QueuedMail } from "./queue.ts"
import { transmitDeps } from "./runtime.ts"

/** Sends a message that `sendMail` queued. */
export default defineTask({
  description: "Send a message that sendMail queued",
  async run(payload: QueuedMail, ctx): Promise<void> {
    if (typeof payload?.message?.html !== "string")
      throw new TypeError("mail:send takes a message that sendMail queued")
    await sendQueued(transmitDeps, unpackMail(payload), ctx.log)
  },
})
