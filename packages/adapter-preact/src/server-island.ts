import { h } from "preact"
import type { ComponentChild } from "preact"
import { useContext, useId, useState } from "preact/hooks"
import {
  DiagnosticError,
  SERVER_ISLAND_ELEMENT,
  renderServerIsland,
  serverIslandProps,
  asyncDataOf,
} from "hamur/adapter"
import { AppContextContext } from "./contexts.ts"
import { settledIsland } from "./island-html.ts"
import { HAMUR_E4401 } from "./diagnostics/HAMUR_E4401.ts"

const isServer = typeof window === "undefined"
const KEPT = { __html: "" }

export interface ServerIslandProps<P extends Record<string, unknown> = Record<string, unknown>> {
  /** The name of a component under `app/server-islands/`. */
  name: string
  props?: P
  /** Rendered with the page; replaced by the island's HTML once the browser has it. */
  fallback?: ComponentChild
}

/** A component rendered on the server in its own request; the page holds its fallback, the core swaps the answer in, and Preact never renders or hydrates it. */
export function ServerIsland<P extends Record<string, unknown> = Record<string, unknown>>({
  name,
  props,
  fallback,
}: ServerIslandProps<P>): ComponentChild {
  const app = useContext(AppContextContext)
  if (!app) throw new DiagnosticError(HAMUR_E4401, { name: "ServerIsland" })
  const id = useId()
  const [kept] = useState(() => !isServer && asyncDataOf(app).hydrating)
  if (isServer)
    return h(SERVER_ISLAND_ELEMENT, settledIsland(renderServerIsland(app, id, name, props).attributes) ?? {}, fallback)
  // While hydrating, the server's element keeps its attributes and nodes: Preact applies no empty innerHTML to it.
  if (kept) return h(SERVER_ISLAND_ELEMENT, { dangerouslySetInnerHTML: KEPT })
  const given = props && Object.keys(props).length ? { props: serverIslandProps(name, props) } : {}
  return h(SERVER_ISLAND_ELEMENT, { name, ...given }, fallback)
}
