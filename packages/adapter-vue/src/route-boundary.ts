import { defineComponent, getCurrentInstance, onErrorCaptured, shallowRef, watch } from "vue"
import type { ComponentInternalInstance, PropType } from "vue"

/** `onErrorCaptured` also runs while Vue renders on the server, and swallows the error there; `ssrRender` reads what it caught. */
export const caught = new WeakMap<ComponentInternalInstance, { error: unknown }>()

/** Errors a route boundary's own render threw, which no route boundary above may catch. */
export const rethrown = new WeakSet<object>()

/** Wraps a boundary's render: what comes up from it is marked, and goes on to the app's error handler. */
export const Guard = defineComponent({
  name: "HamurBoundaryGuard",
  setup(_, { slots }) {
    onErrorCaptured((thrown) => {
      if (typeof thrown === "object" && thrown !== null) rethrown.add(thrown)
    })
    return () => slots.default?.()[0]
  },
})

/** Shows its fallback for an error below it until `resetOn` is another object, which every navigation and update builds. */
export const RouteBoundary = defineComponent({
  name: "HamurRouteBoundary",
  props: {
    resetOn: { type: null, default: null },
    fallback: { type: Function as PropType<(error: unknown) => unknown>, required: true },
  },
  setup(props, { slots }) {
    const failed = shallowRef(false)
    const error = shallowRef<unknown>()
    watch(
      () => props.resetOn,
      () => {
        failed.value = false
        error.value = undefined
      },
    )
    const instance = getCurrentInstance()!
    onErrorCaptured((thrown) => {
      if (typeof thrown === "object" && thrown !== null && rethrown.has(thrown)) return
      error.value = thrown
      failed.value = true
      caught.set(instance, { error: thrown })
      return false
    })
    return () => (failed.value ? (props.fallback(error.value) as never) : slots.default?.())
  },
})
