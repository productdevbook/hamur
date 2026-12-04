import type { AppContext } from "hamur/app"
import type { PwaStore } from "../client/store.ts"

export const NO_MODULE = "usePwa() needs the @hamur/pwa module in hamur.config.ts modules"

export function pwaOf(app: AppContext): PwaStore {
  const store = (app as { pwa?: PwaStore }).pwa
  if (!store) throw new Error(NO_MODULE)
  return store
}
