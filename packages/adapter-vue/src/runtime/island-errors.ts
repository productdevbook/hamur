import type { AppConfig } from "vue"
import type { ClientContext } from "hamur/adapter"
import { reportIslandError } from "hamur/adapter"

// `ErrorCodes` 0 and 1 of @vue/runtime-core 3.5.44: dev strings, then the production reference links.
export const RENDER_INFO = new Set([
  "setup function",
  "render function",
  "https://vuejs.org/error-reference/#runtime-0",
  "https://vuejs.org/error-reference/#runtime-1",
])

/**
 * The error handler of an island's own app: a setup or render throw fails the island, and the page stays. Any other error is
 * uncaught, as a React island's event handler throw is, so it reaches `window`.
 */
export function islandErrorHandler(app: ClientContext["app"], el: Element): NonNullable<AppConfig["errorHandler"]> {
  return (error, _instance, info) => {
    if (RENDER_INFO.has(info)) return reportIslandError(app, el, error, { render: true })
    if (typeof reportError === "function") reportError(error)
    else console.error(error)
  }
}
