import { createElement, use, useContext, useId, useState, type ReactNode } from "react"
import {
  DiagnosticError,
  SERVER_ISLAND_ELEMENT,
  renderServerIsland,
  serverIslandProps,
  asyncDataOf,
} from "hamur/adapter"
import { AppContextContext } from "./contexts.ts"
import { HAMUR_E4001 } from "./diagnostics/HAMUR_E4001.ts"

const isServer = typeof window === "undefined"
const KEPT = { __html: "" }

export interface ServerIslandProps<P extends Record<string, unknown> = Record<string, unknown>> {
  /** The name of a component under `app/server-islands/`. */
  name: string
  props?: P
  /** Rendered with the page; replaced by the island's HTML once the browser has it. */
  fallback?: ReactNode
}

/** A component rendered on the server in its own request; the page holds its fallback, the core swaps the answer in, and React never renders or hydrates it. */
export function ServerIsland<P extends Record<string, unknown> = Record<string, unknown>>({
  name,
  props,
  fallback,
}: ServerIslandProps<P>): ReactNode {
  const app = useContext(AppContextContext)
  if (!app) throw new DiagnosticError(HAMUR_E4001, { name: "ServerIsland" })
  const id = useId()
  const [kept] = useState(() => !isServer && asyncDataOf(app).hydrating)
  if (isServer)
    return createElement(SERVER_ISLAND_ELEMENT, use(renderServerIsland(app, id, name, props).attributes), fallback)
  // While hydrating, the server's element keeps its attributes and nodes: React applies no empty innerHTML to it.
  if (kept)
    return createElement(SERVER_ISLAND_ELEMENT, { suppressHydrationWarning: true, dangerouslySetInnerHTML: KEPT })
  const given = props && Object.keys(props).length ? { props: serverIslandProps(name, props) } : {}
  return createElement(SERVER_ISLAND_ELEMENT, { name, ...given }, fallback)
}
