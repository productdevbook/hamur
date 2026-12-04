import { defineComponent } from "vue"
import type { PropType, SetupContext } from "vue"
import { settledOf } from "hamur/adapter"
import type { Settled } from "hamur/adapter"

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"
const isDev = (import.meta as { dev?: boolean }).dev === true
let warned = false

function show(outcome: Settled, slots: SetupContext["slots"]) {
  if (outcome.status === "rejected") {
    if (!slots.error) throw outcome.reason
    return () => slots.error!({ error: outcome.reason })
  }
  if (!slots.default) {
    if (isDev && !warned) {
      warned = true
      console.warn("Await has nothing to render for its value")
    }
    return () => null
  }
  return () => slots.default!({ value: outcome.value })
}

export default defineComponent({
  name: "AwaitValue",
  props: { resolve: { type: null as unknown as PropType<unknown>, required: true } },
  setup(props, { slots }) {
    const resolve = props.resolve
    if (!isThenable(resolve)) return show({ status: "fulfilled", value: resolve }, slots)
    const known = settledOf(resolve)
    if (known) return show(known, slots)
    return Promise.resolve(resolve)
      .then(
        (value): Settled => ({ status: "fulfilled", value }),
        (reason): Settled => ({ status: "rejected", reason }),
      )
      .then((outcome) => show(outcome, slots))
  },
})
