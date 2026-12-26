import { defineComponent, h, inject, useId } from "vue"
import type { PropType } from "vue"
import {
  DiagnosticError,
  SERVER_ISLAND_ELEMENT,
  renderServerIsland,
  serverIslandProps,
  asyncDataOf,
} from "hamur/adapter"
import { AppKey } from "./keys.ts"
import { HAMUR_E4104 } from "./diagnostics/HAMUR_E4104.ts"

const isServer = typeof document === "undefined"

export interface ServerIslandProps {
  /** The name of a component under `app/server-islands/`. */
  name: string
  props?: Record<string, unknown>
}

/**
 * A component rendered on the server in its own request; the page holds the `fallback` slot, the core swaps the answer in,
 * and Vue never renders or hydrates it.
 */
export const ServerIsland = defineComponent({
  name: "ServerIsland",
  props: {
    name: { type: String, required: true },
    props: { type: Object as PropType<ServerIslandProps["props"]>, default: undefined },
  },
  setup(props, { slots }) {
    const app = inject(AppKey, null)
    if (!app) throw new DiagnosticError(HAMUR_E4104, { name: "ServerIsland" })
    const id = useId()
    if (isServer)
      return renderServerIsland(app, id, props.name, props.props).attributes.then(
        (attributes) => () => h(SERVER_ISLAND_ELEMENT, attributes, slots.fallback?.()),
      )
    // While hydrating, the server's element keeps its attributes and nodes: Vue patches every prop of a custom element, so it has none, and no children to compare.
    if (asyncDataOf(app).hydrating) return () => h(SERVER_ISLAND_ELEMENT)
    return () => {
      const given =
        props.props && Object.keys(props.props).length ? { props: serverIslandProps(props.name, props.props) } : {}
      return h(SERVER_ISLAND_ELEMENT, { name: props.name, ...given }, slots.fallback?.())
    }
  },
})
