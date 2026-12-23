import { inject } from "vue"
import { requireApp } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { AppKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

/** The app of the page for a hook that reads none of its parts; `useApp` gives one whose parts are all there. */
export function useHeldApp(): AppContext {
  const app = inject(AppKey, null)
  if (!app) requireApp("useApp", HAMUR_E4104)
  return app
}
