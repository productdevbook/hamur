import { untrack } from "solid-js"
import type { AppContext } from "hamur/app"
import { useAppState } from "../contexts.ts"

/** The app of the page for a hook that reads none of its parts; `useApp` gives one whose parts are all there. */
export function useHeldApp(): AppContext {
  return untrack(useAppState("useApp")).app
}
