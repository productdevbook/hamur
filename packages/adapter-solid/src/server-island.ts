import { createComponent, createUniqueId, useContext } from "solid-js"
import type { Component } from "solid-js"
import { dynamic, isServer } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import {
  DiagnosticError,
  SERVER_ISLAND_ELEMENT,
  renderServerIsland,
  serverIslandProps,
  asyncDataOf,
} from "hamur/adapter"
import { AppContext } from "./contexts.ts"
import { settledIsland } from "./island-html.ts"
import { HAMUR_E4302 } from "./diagnostics/HAMUR_E4302.ts"

const ServerIslandElement = dynamic(() => SERVER_ISLAND_ELEMENT, { static: true }) as Component<Record<string, unknown>>

export interface ServerIslandProps<P extends Record<string, unknown> = Record<string, unknown>> {
  /** The name of a component under `app/server-islands/`. */
  name: string
  props?: P
  /** Rendered with the page; replaced by the island's HTML once the browser has it. */
  fallback?: JSX.Element
}

/** A component rendered on the server in its own request; the page holds its fallback, the core swaps the answer in, and Solid never renders or hydrates it. */
export function ServerIsland<P extends Record<string, unknown> = Record<string, unknown>>(
  props: ServerIslandProps<P>,
): JSX.Element {
  const state = useContext(AppContext)
  if (!state) throw new DiagnosticError(HAMUR_E4302, { name: "ServerIsland" })
  const id = createUniqueId()
  const app = state().app
  if (isServer) {
    const attributes = settledIsland(renderServerIsland(app, id, props.name, props.props).attributes) ?? {}
    return createComponent(ServerIslandElement, {
      ...attributes,
      get children() {
        return props.fallback
      },
    })
  }
  // While hydrating, the server's element keeps its attributes and nodes: an element with no props and no children is left as it is.
  if (asyncDataOf(app).hydrating) return createComponent(ServerIslandElement, {})
  return createComponent(ServerIslandElement, {
    get name() {
      return props.name
    },
    get props() {
      const given = props.props
      return given && Object.keys(given).length ? serverIslandProps(props.name, given) : undefined
    },
    get children() {
      return props.fallback
    },
  })
}
