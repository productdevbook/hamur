import { defineComponent, h, onBeforeUpdate, provide, shallowReactive, shallowRef, watchEffect } from "vue"
import type { Component, PropType, VNode } from "vue"
import type { ErrorPageProps } from "hamur/app"
import type { RenderEntry, RouteValue } from "hamur/adapter"
import { EntryKey, ErrorKey, OutletKey, RouteKey, SlotTreesKey, SlotsKey } from "./keys.ts"
import { usePageSuspense, type Painting } from "./suspense.ts"

export const Entry: Component = defineComponent({
  name: "HamurEntry",
  props: {
    component: { type: null, required: true },
    entryProps: { type: null, default: null },
    dataKey: { type: String, required: true },
    outlets: { type: Object as PropType<Record<string, () => VNode | undefined> | null>, default: null },
    slotTrees: { type: Object as PropType<RenderEntry["outlets"]>, default: undefined },
    caught: { type: Boolean, default: false },
    route: { type: Object as PropType<RouteValue | null>, default: null },
  },
  setup(props, { slots }) {
    provide(EntryKey, () => props.dataKey)
    provide(SlotsKey, () => props.outlets)
    provide(SlotTreesKey, () => props.slotTrees)
    if (props.route) {
      const own = shallowReactive({ ...props.route })
      provide(RouteKey, own)
      watchEffect(() => void Object.assign(own, props.route ?? {}))
    }
    if (props.caught) provide(ErrorKey, { shown: shallowRef((props.entryProps as { error: ErrorPageProps }).error) })
    const outlet = shallowRef(slots.default)
    onBeforeUpdate(() => void (outlet.value = slots.default))
    provide(OutletKey, outlet)
    // Vue patches the mounted type in place. A later refresh imports a different object for
    // the same SFC, which would remount it and lose state on the first data update.
    if (import.meta.hot) {
      let mounted = props.component
      return () => {
        const next = props.component
        if (!next?.__hmrId || next.__hmrId !== mounted?.__hmrId) mounted = next
        return h(mounted as never, props.entryProps, slots as never)
      }
    }
    return () => h(props.component as never, props.entryProps, slots as never)
  },
})

/** One `Suspense` per page level: an async `setup` renders once it resolves, and a new page replaces the slot only then. */
export const PageLevel = defineComponent({
  name: "HamurPage",
  props: {
    painting: { type: Object as PropType<Painting>, required: true },
    entry: { type: Object as PropType<VNode>, required: true },
  },
  setup(props) {
    const suspense = usePageSuspense(props.painting)
    return () => suspense(props.entry)
  },
})
