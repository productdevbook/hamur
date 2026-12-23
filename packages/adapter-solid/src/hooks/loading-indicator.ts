import type { Accessor } from "solid-js"
import { createComponent, createEffect, createSignal, onSettled, untrack } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { LoadingIndicatorActions, LoadingIndicatorProps, LoadingIndicatorOptions } from "hamur/adapter"
import { createLoadingIndicator, loadingIndicatorOptions, paintLoadingIndicator } from "hamur/adapter"
import { useAppState } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"
import { element, Div } from "./shared.ts"

export function useLoadingIndicator(
  options?: LoadingIndicatorOptions,
): { progress: Accessor<number>; isLoading: Accessor<boolean>; error: Accessor<boolean> } & LoadingIndicatorActions {
  const store = createLoadingIndicator(useHeldApp(), options)
  const navigation = untrack(useAppState("useLoadingIndicator")).navigation
  const [state, setState] = createSignal(store.get())
  onSettled(() => {
    setState(() => store.get())
    const unsubscribe = store.subscribe(() => setState(() => store.get()))
    const unfollow = store.follow(navigation)
    return () => {
      unsubscribe()
      unfollow()
    }
  })
  return {
    progress: () => state().progress,
    isLoading: () => state().isLoading,
    error: () => state().error,
    start: store.start,
    finish: store.finish,
    set: store.set,
    clear: store.clear,
  }
}

export function LoadingIndicator(props: LoadingIndicatorProps): JSX.Element {
  const indicator = useLoadingIndicator(untrack(() => loadingIndicatorOptions(props)))
  let element: HTMLElement | undefined
  createEffect(
    () => ({
      state: { progress: indicator.progress(), isLoading: indicator.isLoading(), error: indicator.error() },
      style: { color: props.color, errorColor: props.errorColor, height: props.height },
    }),
    ({ state, style }) => {
      if (element) paintLoadingIndicator(element, state, style)
    },
  )
  return createComponent(Div, {
    "data-hamur-loading-indicator": "",
    "aria-hidden": "true",
    ref: (node: HTMLElement) => (element = node),
  })
}
