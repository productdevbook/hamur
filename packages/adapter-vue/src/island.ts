import { defineComponent, h, inject, onMounted, useId } from "vue"
import type { Component, PropType } from "vue"
import {
  connectIslands,
  DiagnosticError,
  ISLAND_ELEMENT,
  islandAttributes,
  islandReferenceKey,
  isIslandReference,
  renderIsland,
  type IslandComponent,
  type IslandOn,
  wholeApp,
} from "hamur/adapter"
import { AppKey } from "./keys.ts"
import { HAMUR_E4104 } from "./diagnostics/HAMUR_E4104.ts"

const isServer = typeof document === "undefined"

export interface IslandProps {
  /** The default export of a file under `app/islands/`, or an island of another library (`#app/islands/<library>/<name>`). */
  component: Component | IslandComponent
  props?: Record<string, unknown>
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  on?: IslandOn
  /** The island's id across swaps; a swap to a page with the same id keeps its element and state. */
  persist?: string
  /** With `persist`, a swap keeps the island's old props. */
  persistProps?: boolean
}

/**
 * `component` rendered as a root of its own inside `<hamur-island>`, hydrated on its own in the browser, on an island page, or an
 * island of another library on any page, whose element the page's hydration keeps;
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
    const app = wholeApp(inject(AppKey, null))
    if (!app) throw new DiagnosticError(HAMUR_E4104, { name: "Island" })
    const id = useId()
    // In the browser an Island only runs inside an island that hydrates: Vue patches every prop of a custom element while hydrating, so the element has none, and no children to compare.
    if (!isServer) {
      if (!isIslandReference(props.component)) return () => h(ISLAND_ELEMENT)
      onMounted(() => connectIslands(app))
      return () => {
        const component = props.component as IslandComponent
        return h(ISLAND_ELEMENT, {
          key: islandReferenceKey(component),
          ...islandAttributes(component, props.props ?? {}, props.on, {
            persist: props.persist,
            persistProps: props.persistProps,
          }),
        })
      }
    }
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
