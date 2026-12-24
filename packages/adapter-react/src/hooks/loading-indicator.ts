import type { ReactNode } from "react"
import { createElement, useContext, useEffect, useRef, useSyncExternalStore } from "react"
import type {
  LoadingIndicatorActions,
  LoadingIndicatorProps,
  LoadingIndicatorOptions,
  LoadingIndicatorState,
} from "hamur/adapter"
import { createLoadingIndicator, loadingIndicatorOptions, paintLoadingIndicator } from "hamur/adapter"
import { NavigationContext } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): LoadingIndicatorState & LoadingIndicatorActions {
  const store = createLoadingIndicator(useHeldApp(), options)
  const source = useContext(NavigationContext)
  useEffect(() => (source ? store.follow(source) : undefined), [store, source])
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  return { ...state, start: store.start, finish: store.finish, set: store.set, clear: store.clear }
}

export function LoadingIndicator(props: LoadingIndicatorProps): ReactNode {
  const { color, errorColor, height } = props
  const state = useLoadingIndicator(loadingIndicatorOptions(props))
  const element = useRef<HTMLDivElement>(null)
  const { progress, isLoading, error } = state
  useEffect(() => {
    if (element.current)
      paintLoadingIndicator(element.current, { progress, isLoading, error }, { color, errorColor, height })
  }, [progress, isLoading, error, color, errorColor, height])
  return createElement("div", { ref: element, "data-hamur-loading-indicator": "", "aria-hidden": "true" })
}
