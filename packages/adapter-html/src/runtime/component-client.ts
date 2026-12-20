import type { AppContext } from "hamur/app"
import { DiagnosticError, fetchServerComponent, serverComponentProps, takeServerHTML } from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import { currentState, repaintPage } from "../context.ts"
import { isPage, serverComponentHTML, serverComponentId } from "../server-component.ts"
import { HAMUR_E4501 } from "../diagnostics/HAMUR_E4501.ts"

type Shown = { view: ServerComponentView } | { error: unknown } | "loading"

const shown = new WeakMap<AppContext, Map<string, Shown>>()

/**
 * The client side of a server-only component. A paint is a string, so the answer of a component the browser has not
 * seen is requested once and paints again; the server HTML of the page that loaded, and the markup of a server-only page the
 * navigator fetched, are taken from the DOM and kept by name and props.
 */
export function serverComponent(name: string): (props?: Record<string, unknown>) => string {
  return (props = {}) => {
    const state = currentState()
    if (!state) throw new DiagnosticError(HAMUR_E4501, { name: `${name}.server` })
    const { app } = state
    const text = isPage(name) ? "" : serverComponentProps(name, props)
    const uid = serverComponentId(name, text)
    let kept = shown.get(app)
    if (!kept) shown.set(app, (kept = new Map()))
    const key = `${name}\0${text}`
    let entry = kept.get(key)
    if (!entry || isPage(name)) {
      const html = takeServerHTML(app, uid, name)
      if (html !== undefined) kept.set(key, (entry = { view: { html } }))
    }
    if (!entry) {
      kept.set(key, "loading")
      fetchServerComponent(app, name, text)
        .then(
          (view) => kept.set(key, { view }),
          (error: unknown) => kept.set(key, { error }),
        )
        .then(repaintPage)
      return serverComponentHTML(name, uid, "")
    }
    if (entry === "loading") return serverComponentHTML(name, uid, "")
    if ("error" in entry) throw entry.error
    if (entry.view.head) state.entries?.push(state.head.push(entry.view.head))
    return serverComponentHTML(name, uid, String(entry.view.html))
  }
}
