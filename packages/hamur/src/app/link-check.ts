import { clientPathReason, hasRedirectRule, type ClientPaths, type PageProbe } from "./client-paths.ts"
import { stripBase } from "../shared/url.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3014 } from "../shared/diagnostics/client/HAMUR_W3014.ts"

export interface LinkCheckOptions {
  baseURL: string
  paths: ClientPaths
  /** The page for a path below `baseURL`; a path it returns nothing for, and no file or rule answers, is reported. */
  matchPage: PageProbe
  /** The page file that is rendering the links now, as shown in the message; none leaves the message without it. */
  rendered(): string | undefined
  report(message: string): void
  /** `input` of `app/reroute.ts` on a link's based path and query: the app path it maps to, or undefined. A path it maps is judged as that path. */
  reroute?(href: string): string | undefined | Promise<string | undefined>
  /** `false` records the paths it sees without reporting them until `start()`; the browser's hydration render, which the server already checked. */
  active?: boolean
}

export interface LinkCheck {
  check(href: string): void
  start(): void
}

/** The app path of a based `href` that points into this app, or undefined for anything the check does not judge. */
function appPath(href: string, baseURL: string): string | undefined {
  if (!/^\/(?!\/)/.test(href)) return undefined
  let pathname: string
  try {
    pathname = new URL(href, "http://hamur.invalid").pathname
  } catch {
    return undefined
  }
  return stripBase(pathname, baseURL)
}

/** Reports each path that no page, server route, public file or route rule answers, once. */
export function createLinkCheck({
  baseURL,
  paths,
  matchPage,
  rendered,
  report,
  reroute,
  active = true,
}: LinkCheckOptions): LinkCheck {
  const seen = new Set<string>()
  let on = active
  const answered = (path: string) =>
    clientPathReason(path, paths, matchPage) !== "no-page" || hasRedirectRule(path, paths)
  const warn = (path: string, file: string | undefined) =>
    report(
      diagnostic(HAMUR_W3014, {
        path: JSON.stringify(path),
        rendered: file ? ` (rendered by ${file})` : "",
      }),
    )
  const judge = (path: string, mapped: string | undefined, file: string | undefined) => {
    if (mapped === undefined || !answered(/^[^?#]*/.exec(mapped)![0])) warn(path, file)
  }
  return {
    start() {
      on = true
    },
    check(href) {
      const path = appPath(href, baseURL)
      if (path === undefined || seen.has(path)) return
      seen.add(path)
      if (!on || answered(path)) return
      const file = rendered()
      if (!reroute) return warn(path, file)
      let mapped: string | undefined | Promise<string | undefined>
      try {
        mapped = reroute(href)
      } catch {
        return
      }
      if (mapped instanceof Promise)
        return void mapped.then(
          (to) => judge(path, to, file),
          () => {},
        )
      judge(path, mapped, file)
    },
  }
}
