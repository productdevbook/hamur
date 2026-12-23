import { createElement } from "preact"
import { useContext, useEffect, useRef, useState as useLocalState } from "preact/hooks"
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
  const [state, setState] = useLocalState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  useEffect(() => (source ? store.follow(source) : undefined), [store, source])
  return { ...state, start: store.start, finish: store.finish, set: store.set, clear: store.clear }
}

export function LoadingIndicator(props: LoadingIndicatorProps) {
  const { color, errorColor, height } = props
  const { progress, isLoading, error } = useLoadingIndicator(loadingIndicatorOptions(props))
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (element.current)
      paintLoadingIndicator(element.current, { progress, isLoading, error }, { color, errorColor, height })
  }, [progress, isLoading, error, color, errorColor, height])
  return createElement("div", { ref: element, "data-hamur-loading-indicator": "", "aria-hidden": "true" })
}
