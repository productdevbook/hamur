import type { HamurEvent } from "./event.ts"

export type FileAccess = (event: HamurEvent, path: string) => Promise<boolean>

let app: FileAccess | undefined

/** Called by the app handler with the check of the `routeRules` it was given. */
export function setFileAccess(check: FileAccess): void {
  app = check
}

/**
 * Applies the `ipRestriction` and `basicAuth` rules of the public file at `path`, below `app.baseURL`, to `event`: throws the 403
 * or 401 of the rule. True when a rule covers the file; the answer is then for this caller only and no cache stores it.
 */
export async function requireFileAccess(event: HamurEvent, path: string): Promise<boolean> {
  if (!app) throw new TypeError("requireFileAccess needs a running app handler")
  return app(event, path)
}
