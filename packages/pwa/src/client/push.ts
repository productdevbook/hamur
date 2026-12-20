import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6207 } from "../diagnostics/HAMUR_E6207.ts"

export const NO_WORKER = HAMUR_E6207.message
const READY_WAIT = 10_000

function keyBytes(publicKey: string): Uint8Array<ArrayBuffer> {
  const binary = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

export async function subscribeWith(
  container: ServiceWorkerContainer | undefined,
  publicKey: string,
  wait = READY_WAIT,
): Promise<PushSubscriptionJSON> {
  if (!container) throw new DiagnosticError(HAMUR_E6207, {})
  let timer: ReturnType<typeof setTimeout> | undefined
  let registration: ServiceWorkerRegistration
  try {
    registration = await Promise.race([
      container.ready,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DiagnosticError(HAMUR_E6207, {})), wait)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
  const { pushManager } = registration
  const subscribe = () => pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
  let subscription: PushSubscription
  try {
    subscription = await subscribe()
  } catch (error) {
    if ((error as { name?: unknown } | null)?.name !== "InvalidStateError") throw error
    const earlier = await pushManager.getSubscription()
    if (!earlier) throw error
    await earlier.unsubscribe()
    subscription = await subscribe()
  }
  return subscription.toJSON()
}

/** Subscribes the page's service worker registration to push with the app's VAPID public key; a subscription made with another key is unsubscribed first. */
export function subscribePush(publicKey: string): Promise<PushSubscriptionJSON> {
  return subscribeWith(typeof navigator === "undefined" ? undefined : navigator.serviceWorker, publicKey)
}
