import type { AppContext } from "./app.ts"
import { logClient } from "./client-log.ts"

/** Registers `<baseURL>sw.js` as a classic script after hydration; a rejection is logged once and nothing else happens. */
export function registerServiceWorker(app: AppContext, baseURL: string): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  const base = `${baseURL.replace(/\/+$/, "")}/`
  app.hooks.hookOnce("app:mounted", () => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch((error: unknown) => {
      logClient(
        "warn",
        `[hamur] the service worker did not register: ${error instanceof Error ? error.message : String(error)}`,
      )
    })
  })
}

/** `serviceWorker.generate: "unregister"`; removes the registration of `<baseURL>` on `app:mounted` when there is one. */
export function unregisterServiceWorker(app: AppContext, baseURL: string): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  const base = `${baseURL.replace(/\/+$/, "")}/`
  app.hooks.hookOnce("app:mounted", () => {
    navigator.serviceWorker
      .getRegistration(base)
      .then((registration) => registration?.unregister())
      .catch((error: unknown) => {
        logClient(
          "warn",
          `[hamur] the service worker did not unregister: ${error instanceof Error ? error.message : String(error)}`,
        )
      })
  })
}
