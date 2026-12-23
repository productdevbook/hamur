import { createSubscriber } from "svelte/reactivity"
import type { NavigationState } from "hamur/adapter"
import { useAppState } from "../contexts.ts"

export function useNavigation(): NavigationState {
  const navigation = useAppState("useNavigation")().navigation
  const subscribe = createSubscriber((update) => navigation.subscribe(update))
  const read = <K extends keyof NavigationState>(key: K): NavigationState[K] => {
    subscribe()
    return navigation.get()[key]
  }
  return {
    get state() {
      return read("state")
    },
    get to() {
      return read("to")
    },
    get type() {
      return read("type")
    },
    get from() {
      return read("from")
    },
    get complete() {
      return read("complete")
    },
    get revalidation() {
      return read("revalidation")
    },
    get pending() {
      return read("pending")
    },
  }
}
