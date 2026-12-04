import { defineTask } from "hamur/server"
import { runDelivery } from "./notify.ts"
import { unpackDelivery, type QueuedDelivery } from "./queue.ts"
import { deliverDeps } from "./runtime.ts"

/** Performs one delivery that `notify` queued. */
export default defineTask({
  description: "Make one delivery that notify queued",
  async run(payload: QueuedDelivery, ctx): Promise<void> {
    if (typeof payload?.channel !== "string")
      throw new TypeError("notifications:deliver takes a delivery that notify queued")
    await runDelivery(deliverDeps, await unpackDelivery(payload), ctx.log)
  },
})
