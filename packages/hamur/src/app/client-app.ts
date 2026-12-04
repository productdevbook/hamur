import type { AppContext } from "./app.ts"

let clientApp: AppContext | undefined

/** Set by the client entry, so code without an app argument finds the page's app. */
export function setClientApp(app: AppContext | undefined): void {
  clientApp = app
}

export function getClientApp(): AppContext | undefined {
  return clientApp
}
