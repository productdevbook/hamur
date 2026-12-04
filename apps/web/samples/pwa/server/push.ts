import { sendPush } from "@hamur/pwa/server"
import { createError, defineHandler, useRuntimeConfig, useStorage } from "hamur/server"

type PushSubscription = Parameters<typeof sendPush>[0]
type Vapid = Parameters<typeof sendPush>[2]["vapid"]

async function keyOf(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

export const subscribe = defineHandler({
  route: "/api/push",
  method: "POST",
  async handler(input: PushSubscriptionJSON) {
    const { endpoint, keys } = input
    if (!endpoint || !keys?.p256dh || !keys.auth) throw createError({ status: 400, message: "Not a push subscription" })
    const subscription: PushSubscription = { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }
    await useStorage("push").setItem(await keyOf(endpoint), subscription)
    return { subscribed: true }
  },
})

// Guard this route: whoever can call it pushes to every subscriber.
export const notify = defineHandler({
  route: "/api/push/notify",
  method: "POST",
  async handler({ title, body }: { title: string; body: string }, { event }) {
    const vapid = useRuntimeConfig(event).vapid as Vapid
    const store = useStorage("push")
    let sent = 0
    for (const key of await store.getKeys()) {
      const subscription = await store.getItem<PushSubscription>(key)
      if (!subscription) continue
      const { gone } = await sendPush(subscription, JSON.stringify({ title, body }), { vapid, urgency: "high" })
      if (gone) await store.removeItem(key)
      else sent += 1
    }
    return { sent }
  },
})
