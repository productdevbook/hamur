import { useContext, useSyncExternalStore } from "react"
import type { NavigationState } from "hamur/adapter"
import { NavigationContext } from "../contexts.ts"
import { noopSubscribe, IDLE } from "./shared.ts"

export function useNavigation(): NavigationState {
  const source = useContext(NavigationContext)
  return useSyncExternalStore(source ? source.subscribe : noopSubscribe, source ? source.get : () => IDLE, () => IDLE)
}
