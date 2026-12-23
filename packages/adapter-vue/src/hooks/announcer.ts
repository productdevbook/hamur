import type { Ref } from "vue"
import { computed, defineComponent, h, onMounted, shallowRef, watch, onUnmounted } from "vue"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
} from "hamur/adapter"
import {
  createRouteAnnouncer,
  createAnnouncer,
  announcerActions,
  announcerRole,
  hideAnnouncer,
  ROUTE_ANNOUNCER_ID,
  ANNOUNCER_POLITE_ID,
  ANNOUNCER_ASSERTIVE_ID,
} from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"
import { whileMounted } from "./shared.ts"

export function useRouteAnnouncer(): {
  message: Readonly<Ref<string>>
  politeness: Readonly<Ref<RouteAnnouncerPoliteness>>
} & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useHeldApp())
  const state = shallowRef(store.get())
  whileMounted(() => {
    state.value = store.get()
    return store.subscribe(() => (state.value = store.get()))
  })
  return {
    message: computed(() => state.value.message),
    politeness: computed(() => state.value.politeness),
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export const RouteAnnouncer = defineComponent(
  (props: { politeness?: RouteAnnouncerPoliteness }, { attrs }) => {
    const store = createRouteAnnouncer(useHeldApp())
    const { message, politeness } = useRouteAnnouncer()
    const element = shallowRef<HTMLElement | null>(null)
    const key = {}
    const tick = shallowRef(0)
    const owner = computed(() => (tick.value, store.claim(key, () => tick.value++)))
    let unmount: (() => void) | undefined
    let stop: (() => void) | undefined
    onMounted(() => {
      stop = watch(
        owner,
        (owns) => {
          unmount?.()
          unmount = undefined
          if (!owns) return
          unmount = store.mount()
          if (!attrs.class && !attrs.style && element.value) hideAnnouncer(element.value)
        },
        { immediate: true, flush: "post" },
      )
    })
    onUnmounted(() => {
      stop?.()
      unmount?.()
      store.release(key)
    })
    return () => {
      if (!owner.value) return h("div", { "aria-live": "off", "aria-atomic": "true" })
      const live = props.politeness ?? politeness.value
      return h(
        "div",
        { ref: element, id: ROUTE_ANNOUNCER_ID, "aria-live": live, "aria-atomic": "true", role: announcerRole(live) },
        message.value,
      )
    }
  },
  {
    name: "RouteAnnouncer",
    props: ["politeness"],
  },
)

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): {
  message: Readonly<Ref<string>>
  politeness: Readonly<Ref<AnnouncerPoliteness>>
} & AnnouncerActions {
  const store = createAnnouncer(useHeldApp())
  const state = shallowRef(store.get())
  whileMounted(() => {
    state.value = store.get()
    return store.subscribe(() => (state.value = store.get()))
  })
  return {
    message: computed(() => state.value.message),
    politeness: computed(() => state.value.politeness),
    ...announcerActions(store, politeness),
  }
}

export const Announcer = defineComponent(
  () => {
    const store = createAnnouncer(useHeldApp())
    const state = shallowRef(store.get())
    const polite = shallowRef<HTMLElement | null>(null)
    const assertive = shallowRef<HTMLElement | null>(null)
    onMounted(() => {
      for (const element of [polite.value, assertive.value]) if (element) hideAnnouncer(element)
    })
    whileMounted(() => {
      state.value = store.get()
      const stop = store.subscribe(() => (state.value = store.get()))
      const unmount = store.mount()
      return () => {
        stop()
        unmount()
      }
    })
    return () => [
      h(
        "div",
        { ref: polite, id: ANNOUNCER_POLITE_ID, "aria-live": "polite", "aria-atomic": "true", role: "status" },
        state.value.regions.polite,
      ),
      h(
        "div",
        { ref: assertive, id: ANNOUNCER_ASSERTIVE_ID, "aria-live": "assertive", "aria-atomic": "true", role: "alert" },
        state.value.regions.assertive,
      ),
    ]
  },
  { name: "Announcer" },
)
