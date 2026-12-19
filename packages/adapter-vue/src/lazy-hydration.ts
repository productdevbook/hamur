import { defineAsyncComponent, defineComponent, h, onBeforeUnmount, onMounted, provide, shallowRef } from "vue"
import type { Component, PropType } from "vue"
import { NeverHydratedKey } from "./context.ts"
import { HYDRATE_ELEMENT, documentReady, hydrateOnAttribute, replayInteraction, whenTriggered } from "hamur/adapter"
import type { HydrateOn, HydrateOnOptions } from "hamur/adapter"

/** Hydration keeps the server markup in the element; a client render has put at most a comment there yet. */
const served = (element: Element) => element.firstElementChild !== null || (element.textContent ?? "") !== ""

/**
 * Renders the component on the server and, after hydration, keeps its server DOM until `on` fires; after a client
 * navigation it mounts at once. Vue's `__asyncHydrate` loads the chunk before it asks a hydration strategy, so the gate is
 * in the loader of a per-instance `defineAsyncComponent`.
 */
export function defineLazyHydrationComponent<T extends Component>(
  on: HydrateOn,
  loader: () => Promise<{ default: T }>,
  options: Omit<HydrateOnOptions, "signal"> = {},
): T {
  const attribute = hydrateOnAttribute(on)
  return defineComponent({
    name: "LazyHydration",
    inheritAttrs: false,
    props: { onHydrated: Function as PropType<() => void> },
    setup(props, { attrs, slots }) {
      if (on === "never") provide(NeverHydratedKey, true)
      const wrapper = shallowRef<Element>()
      let release: (() => void) | undefined
      const gate = typeof window === "undefined" ? undefined : new Promise<void>((resolve) => (release = resolve))
      const Inner = defineAsyncComponent({
        loader: () =>
          (gate ? gate.then(loader).then((loaded) => documentReady()?.then(() => loaded) ?? loaded) : loader()).then(
            (loaded) => loaded.default,
          ),
        suspensible: false,
      })
      const controller = new AbortController()
      let called = false
      const mounted = () => {
        if (called) return
        called = true
        props.onHydrated?.()
        if (wrapper.value) replayInteraction(wrapper.value)
      }
      onMounted(() => {
        const element = wrapper.value
        if (!release || !element) return
        if (served(element)) void whenTriggered(element, on, { ...options, signal: controller.signal }).then(release)
        else release()
      })
      onBeforeUnmount(() => controller.abort())
      return () =>
        h(HYDRATE_ELEMENT, { on: attribute, ref: wrapper }, [h(Inner, { ...attrs, onVnodeMounted: mounted }, slots)])
    },
  }) as unknown as T
}
