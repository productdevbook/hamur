export const NO_WORKER = "subscribePush needs a service worker (app/sw.ts or serviceWorker.generate)"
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
  if (!container) throw new Error(NO_WORKER)
  let timer: ReturnType<typeof setTimeout> | undefined
  let registration: ServiceWorkerRegistration
  try {
    registration = await Promise.race([
      container.ready,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(NO_WORKER)), wait)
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
