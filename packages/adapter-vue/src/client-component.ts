import { Suspense, defineAsyncComponent, defineComponent, h, inject, onMounted, ref, shallowRef } from "vue"
import type { Component, InjectionKey, Slot } from "vue"

/** Provided by `ClientOnly` with its `fallback` slot; a client-only component below shows it while its chunk loads. */
export const ClientOnlyKey: InjectionKey<{ fallback: Slot | undefined }> = Symbol("hamur.clientOnly")

/**
 * The client side of a client-only component: a comment in the hydration render, the file's chunk once mounted. A `ref` on it
 * reaches the loaded component's instance through `expose`.
 */
export function clientComponent(load: () => Promise<Component | { default: Component }>): Component {
  const Loaded = defineAsyncComponent(load)
  return defineComponent({
    name: "ClientComponent",
    inheritAttrs: false,
    setup(_, { attrs, slots, expose }) {
      const scope = inject(ClientOnlyKey, null)
      const hydrated = ref(scope !== null)
      const inner = shallowRef<Record<PropertyKey, unknown> | null>(null)
      onMounted(() => {
        hydrated.value = true
      })
      expose(
        new Proxy(
          {},
          {
            get: (_target, key) => inner.value?.[key],
            has: (_target, key) => inner.value !== null && key in inner.value,
          },
        ),
      )
      return () => {
        if (!hydrated.value) return null
        const loaded = () => h(Loaded, { ...attrs, ref: inner }, slots)
        return scope ? h(Suspense, null, { default: loaded, fallback: () => scope.fallback?.() }) : loaded()
      }
    },
  })
}
