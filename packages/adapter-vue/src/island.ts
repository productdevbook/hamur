import { defineComponent, h, inject, useId } from "vue"
import type { Component, PropType } from "vue"
import { DiagnosticError, ISLAND_ELEMENT, renderIsland, type IslandOn } from "hamur/adapter"
import { AppKey } from "./context.ts"

const isServer = typeof document === "undefined"

export interface IslandProps {
  /** The default export of a file under `app/islands/`. */
  component: Component
  props?: Record<string, unknown>
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  on?: IslandOn
  /** The island's id across swaps; a swap to a page with the same id keeps its element and state. */
  persist?: string
  /** With `persist`, a swap keeps the island's old props. */
  persistProps?: boolean
}

/**
 * On an island page, `component` rendered as a root of its own inside `<hamur-island>`, hydrated on its own in the browser;
 * the `fallback` slot is what the server renders under `on="only"`, and the default slot is rendered on the server only and given
 * to the island as its default slot, inside `<hamur-slot>`.
 */
export const Island = defineComponent({
  name: "Island",
  props: {
    component: { type: [Object, Function] as PropType<IslandProps["component"]>, required: true },
    props: { type: Object as PropType<IslandProps["props"]>, default: undefined },
    on: { type: [String, Object] as PropType<IslandProps["on"]>, default: undefined },
    persist: { type: String, default: undefined },
    persistProps: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const app = inject(AppKey, null)
    if (!app) throw new DiagnosticError("HAMUR_E4104", "Island must be rendered inside a Hamur app")
    const id = useId()
    // In the browser an Island only runs inside an island that hydrates: Vue patches every prop of a custom element while hydrating, so the element has none, and no children to compare.
    if (!isServer) return () => h(ISLAND_ELEMENT)
    const children = slots.default
    const island = renderIsland(
      app,
      id,
      props.component,
      props.props ?? {},
      props.on,
      children ? { component: () => children() } : undefined,
      { persist: props.persist, persistProps: props.persistProps },
    )
    if (!island.html) return () => h(ISLAND_ELEMENT, island.attributes, slots.fallback?.())
    return island.html.then((html) => () => h(ISLAND_ELEMENT, { ...island.attributes, innerHTML: html }))
  },
})
