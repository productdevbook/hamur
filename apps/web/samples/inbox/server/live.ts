import { requireUserSession } from "@hamur/auth/server"
import { notificationTopic } from "@hamur/notifications/server"
import { defineHandler, subscribe } from "hamur/server"

export const notificationEvents = defineHandler({
  live: true,
  async *handler(_: unknown, { event, signal }) {
    const { user } = await requireUserSession(event)
    const messages = subscribe(notificationTopic({ type: "User", id: user.id }), { signal })
    yield null
    for await (const message of messages) yield message as { notification: string; data: unknown }
  },
})
