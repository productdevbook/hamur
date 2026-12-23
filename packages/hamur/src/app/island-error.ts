import type { ClientErrorApp } from "./client-error.ts"
import { logClient } from "./client-log.ts"
import { noteIslandFailing } from "./island-run.ts"
import { peekPart } from "./parts.ts"

/** `reportIslandError` of `client-error.ts` for an adapter's island entry: at once where that module is on the page, else once it loaded, the island counting as failed meanwhile. */
export function reportIslandError(
  app: ClientErrorApp,
  el: Element,
  thrown: unknown,
  options: { render: boolean },
): void {
  const report = peekPart("islandError")
  if (report) return report(app, el, thrown, options)
  if (options.render) noteIslandFailing(el)
  import("./client-error.ts").then(
    (module) => module.reportIslandError(app, el, thrown, options),
    () => logClient("error", thrown),
  )
}
