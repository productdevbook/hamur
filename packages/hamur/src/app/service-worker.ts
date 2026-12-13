import { logClient } from "./client-log.ts"

/** Registers `<baseURL>sw.js` as a classic script; a rejection is logged once and nothing else happens. */
export function registerServiceWorker(baseURL: string): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  const base = `${baseURL.replace(/\/+$/, "")}/`
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch((error: unknown) => {
    logClient(
      "warn",
      `[hamur] the service worker did not register: ${error instanceof Error ? error.message : String(error)}`,
    )
  })
}

/** `serviceWorker.generate: "unregister"`; removes the registration of `<baseURL>` when there is one. */
export function unregisterServiceWorker(baseURL: string): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  const base = `${baseURL.replace(/\/+$/, "")}/`
  navigator.serviceWorker
    .getRegistration(base)
    .then((registration) => registration?.unregister())
    .catch((error: unknown) => {
      logClient(
        "warn",
        `[hamur] the service worker did not unregister: ${error instanceof Error ? error.message : String(error)}`,
      )
    })
}
