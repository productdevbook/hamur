import { checkStandalone, functionSource } from "../shared/prehydrate.ts"
import type { AppContext } from "../app/app.ts"

/** The attribute that marks the element an `onPrehydrate` script is called with. */
export const PREHYDRATE_ATTRIBUTE = "data-hamur-p"

const recorded = new WeakMap<object, Map<string, string>>()

/** The script of `id`: it drops the mark and itself before calling the function, so hydration finds the markup the client renders. */
const scriptText = (id: string, source: string) =>
  `(function(e){e.removeAttribute("${PREHYDRATE_ATTRIBUTE}");document.currentScript.remove();(${source})(e)})(document.querySelector("[${PREHYDRATE_ATTRIBUTE}=${id}]"))`

/**
 * On the server, records `fn`'s source to run as an inline script right after the element that carries
 * `data-hamur-p="<id>"`, and returns that id; in the browser it does nothing and returns `undefined`.
 */
export function prehydrate(app: AppContext, fn: (el: Element) => void): string | undefined {
  if (!app.event) return undefined
  const source = functionSource(fn)
  if ((import.meta as { dev?: boolean }).dev) checkStandalone(source, "onPrehydrate callback")
  let scripts = recorded.get(app)
  if (!scripts) recorded.set(app, (scripts = new Map()))
  const id = `p${scripts.size}`
  scripts.set(id, scriptText(id, source))
  return id
}

/** The scripts `prehydrate` recorded for `app` by id, the same map as the render goes on; empty when there are none. */
export function prehydrateScripts(app: object): ReadonlyMap<string, string> {
  let scripts = recorded.get(app)
  if (!scripts) recorded.set(app, (scripts = new Map()))
  return scripts
}

/** Forgets what a dropped render pass recorded, so the pass that is sent numbers its ids from `p0`. */
export function resetPrehydrate(app: object): void {
  recorded.get(app)?.clear()
}
