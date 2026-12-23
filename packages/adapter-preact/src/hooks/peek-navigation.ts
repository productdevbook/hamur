import { useContext, useEffect, useState as useLocalState } from "preact/hooks"
import type { NavigationState } from "hamur/adapter"
import { NavigationContext } from "../contexts.ts"
import { IDLE } from "./shared.ts"

/** `useNavigation()`, or with `peeked` the same state read without counting as a read of `pending`. */
export function useNavigationOf(peeked: boolean): NavigationState {
  const source = useContext(NavigationContext)
  const read = () => (source ? (peeked && source.peek?.()) || source.get() : IDLE)
  const [navigation, setNavigation] = useLocalState(read)
  useEffect(() => {
    if (!source) return
    setNavigation(read)
    return source.subscribe(() => setNavigation(read))
  }, [source])
  return navigation
}
