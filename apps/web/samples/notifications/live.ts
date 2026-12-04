import { notificationTopic } from "@hamur/notifications/server"
import { createError, defineHandler, getPrincipal, subscribe } from "hamur/server"

export const notificationEvents = defineHandler({
  live: true,
  async *handler(_: unknown, { event, signal }) {
    const principal = await getPrincipal(event)
    if (!principal) throw createError({ status: 401, message: "Unauthorized" })
    const messages = subscribe(notificationTopic(principal), { signal })
    yield null
    for await (const message of messages) yield message as { notification: string; data: unknown }
  },
})
