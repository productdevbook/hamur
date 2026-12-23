import { useContext } from "react"
import { requireApp } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { HAMUR_E4001 } from "../diagnostics/HAMUR_E4001.ts"
import { AppContextContext } from "../contexts.ts"

/** The app of the page for a hook that reads none of its parts; `useApp` gives one whose parts are all there. */
export function useHeldApp(): AppContext {
  const app = useContext(AppContextContext)
  if (!app) requireApp("useApp", HAMUR_E4001)
  return app
}
