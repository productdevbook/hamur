import type { Logger } from "hamur/server"
import type { FakeStore, FakeWebhook, Shared } from "./data.ts"

export interface DeliveryOptions {
  store: FakeStore
  shared: Shared
  /** Posts a webhook to the app and gives the status it answered. */
  post(headers: Record<string, string>, body: string): Promise<number>
  log(): Logger
  now(): number
}

const encoder = new TextEncoder()

/** How many webhooks are kept to be sent again. */
const MOST_SENT = 50

/** The `webhook-signature` of Standard Webhooks, with the key that `secret` holds after `whsec_`. */
async function signatureOf(secret: string, signed: string): Promise<string> {
  const bytes = Uint8Array.from(atob(secret.slice("whsec_".length)), (char) => char.charCodeAt(0))
  const key = await crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(signed)))
  return `v1,${btoa(String.fromCharCode(...signature))}`
}

/** Sends webhooks one after another, over all runs; one that the app does not take waits for the next run. */
export function createDelivery({ store, shared, post, log, now }: DeliveryOptions) {
  async function send(webhook: FakeWebhook): Promise<void> {
    const { id, type, body } = webhook
    const timestamp = String(Math.floor(now() / 1000))
    const headers = {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": await signatureOf(shared.secret, `${id}.${timestamp}.${body}`),
    }
    let answer: string
    try {
      const status = await post(headers, body)
      if (status >= 200 && status < 300) {
        await store.change(({ data }) => {
          data.webhooks = data.webhooks.filter((waiting) => waiting.id !== id)
          data.sent = [...data.sent.filter((sent) => sent.id !== id), webhook].slice(-MOST_SENT)
        })
        return
      }
      answer = `answered ${status}`
    } catch {
      answer = "did not answer"
    }
    log().warn(`the app ${answer} to the webhook ${type} ${id} of the fake; it is sent again with the next one`)
  }

  function run(list: () => Promise<FakeWebhook[]>): Promise<void> {
    const sent = shared.sending.then(async () => {
      for (const webhook of await list()) await send(webhook)
    })
    shared.sending = sent.catch(() => undefined)
    return sent
  }

  return {
    /** Sends what waits, unless webhooks are held. */
    deliver: () => run(() => store.change(({ data }) => (data.held ? [] : [...data.webhooks]))),
    /** Sends `webhooks` in this order, one that is in it twice twice. */
    sendAll: (webhooks: FakeWebhook[]) => run(async () => webhooks),
  }
}
