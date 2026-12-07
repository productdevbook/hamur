import { $, type Signal, useOnDocument, useSignal } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { START_EVENT, type StartDetail, inRoot } from "./store.ts"

/**
 * `true` once the page's client started: at once in a component rendered in the browser, and when the client of a resumed
 * page starts, so a task that tracks it runs in the browser for a component that resumed and never rendered there.
 */
export function useStarted(): Readonly<Signal<boolean>> {
  const started = useSignal(!isServer)
  useOnDocument(
    START_EVENT,
    $((event: Event, element: Element) => {
      const { root } = (event as CustomEvent<StartDetail>).detail
      if (inRoot(root, element)) started.value = true
    }),
  )
  return started
}
