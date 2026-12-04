import { defineHandler, verifySignedURL } from "hamur/server"

declare function removeSubscriber(id: string): Promise<void>

export const unsubscribe = defineHandler({
  route: "/unsubscribe/:id",
  method: "GET",
  async handler({ id }: { id: string }, { event }) {
    await verifySignedURL(event, { purpose: "unsubscribe" })
    await removeSubscriber(id)
    return { unsubscribed: true }
  },
})
