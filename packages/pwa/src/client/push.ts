import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6207 } from "hamur/diagnostics/pwa/HAMUR_E6207"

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
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyBytes(publicKey),
  })
  return subscription.toJSON()
}

/** Subscribes the page's service worker registration to push with the app's VAPID public key. */
export function subscribePush(publicKey: string): Promise<PushSubscriptionJSON> {
  return subscribeWith(typeof navigator === "undefined" ? undefined : navigator.serviceWorker, publicKey)
}
