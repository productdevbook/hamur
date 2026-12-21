import { accessRuleOf } from "../shared/route-rules.ts"
import type { HamurContext } from "./context.ts"
import { assetsPath } from "./shared.ts"

/** The URL path of the file `name`, relative to the public output or to `/`, as a request spells it. */
export const fileAddress = (name: string): string =>
  `/${name.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/")}`

export interface GuardedApart {
  /**
   * An access rule covers `path` (percent-encoded, below `app.baseURL`) that does not cover `beside`, the address of a file the build
   * makes of it: neither the path nor what it holds may be written there.
   */
  path(path: string, beside: string): boolean
}

/** With `app.cdnURL` another host serves the files below `app.buildAssetsDir`, where no rule runs. */
export function guardedApart(hamur: HamurContext): GuardedApart {
  const ruleOf = accessRuleOf(hamur.routeRules ?? {})
  const { app, dev } = hamur.options
  const assets = `/${assetsPath(hamur)}`
  const elsewhere = (path: string) => !dev && Boolean(app.cdnURL) && path.startsWith(assets)
  return {
    path: (path, beside) =>
      !ruleOf.empty &&
      !(assets !== "/" && elsewhere(path)) &&
      ruleOf(path, elsewhere(beside) ? undefined : beside) !== undefined,
  }
}
