import type { activation, detach, setHidden } from "./activation.ts"
import type { routeValue } from "./context.ts"

/** What `KeptOutlet.svelte` takes from the adapter's base as its `base` prop: it imports nothing from the base at run time, so loading it splits no chunk of the base. */
export interface KeepAliveBase {
  APP_KEY: symbol
  ACTIVATION_KEY: symbol
  routeValue: typeof routeValue
  activation: typeof activation
  detach: typeof detach
  setHidden: typeof setHidden
}
