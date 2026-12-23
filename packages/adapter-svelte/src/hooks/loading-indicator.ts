import { onMount } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type { LoadingIndicatorActions, LoadingIndicatorOptions, LoadingIndicatorState } from "hamur/adapter"
import { createLoadingIndicator } from "hamur/adapter"
import { useAppState } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): LoadingIndicatorState & LoadingIndicatorActions {
  const store = createLoadingIndicator(useHeldApp(), options)
  const navigation = useAppState("useLoadingIndicator")().navigation
  const subscribe = createSubscriber((update) => store.subscribe(update))
  onMount(() => store.follow(navigation))
  const read = <K extends keyof LoadingIndicatorState>(key: K): LoadingIndicatorState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get progress() {
      return read("progress")
    },
    get isLoading() {
      return read("isLoading")
    },
    get error() {
      return read("error")
    },
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}
