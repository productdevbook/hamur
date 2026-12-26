import { useContext, useSyncExternalStore } from "react"
import type { NavigationState } from "hamur/adapter"
import { RootContext } from "../contexts.ts"
import { noopSubscribe, IDLE } from "./shared.ts"

export function useNavigation(): NavigationState {
  const source = useContext(RootContext).navigation
  return useSyncExternalStore(source ? source.subscribe : noopSubscribe, source ? source.get : () => IDLE, () => IDLE)
}
