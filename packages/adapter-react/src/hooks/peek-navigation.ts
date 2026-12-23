import { useContext, useSyncExternalStore } from "react"
import type { NavigationState } from "hamur/adapter"
import { NavigationContext } from "../contexts.ts"
import { noopSubscribe, IDLE } from "./shared.ts"

/** `useNavigation()` for a reader that never shows `pending`, so it does not hold a pending navigation's commit. */
export function usePeekedNavigation(): NavigationState {
  const source = useContext(NavigationContext)
  return useSyncExternalStore(
    source ? source.subscribe : noopSubscribe,
    source ? (source.peek ?? source.get) : () => IDLE,
    () => IDLE,
  )
}
