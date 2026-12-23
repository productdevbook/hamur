import { stripBase } from "./strip-base.ts"

/** `pathname` with the slash `app.trailingSlash: "always"` wants, or undefined for the root, a file-like path, `/_hamur/` and a path that has it. */
export function slashForm(pathname: string, baseURL: string): string | undefined {
  const path = stripBase(pathname, baseURL)
  if (
    path === undefined ||
    path.length < 2 ||
    path.endsWith("/") ||
    path.startsWith("/_hamur/") ||
    path.lastIndexOf(".") > path.lastIndexOf("/")
  )
    return undefined
  return `${pathname}/`
}

export const SCHEME = /^[A-Za-z][A-Za-z\d+.-]*:/

export const DEFAULT_LINK_PROTOCOLS: readonly string[] = ["http", "https", "mailto", "tel", "sms"]

let linkProtocols: ReadonlySet<string> = new Set(DEFAULT_LINK_PROTOCOLS)

/** Config `app.linkProtocols`, set by the client entry and `createAppHandler`. */
export function setLinkProtocols(protocols: readonly string[] = DEFAULT_LINK_PROTOCOLS): void {
  linkProtocols = new Set(protocols.map((protocol) => protocol.toLowerCase()))
}

/** The scheme of a target as the browser's URL parser reads it, lower-cased and without `:`; `undefined` for a path. */
export function linkScheme(to: string): string | undefined {
  const first = to.charCodeAt(0)
  if (first === 0x2f || first === 0x3f || first === 0x23) return undefined
  return SCHEME.exec(cleanTarget(to))?.[0].slice(0, -1).toLowerCase()
}

/** The scheme of `to` when `app.linkProtocols` does not list it. */
export function blockedScheme(to: string): string | undefined {
  const scheme = linkScheme(to)
  return scheme !== undefined && !linkProtocols.has(scheme) ? scheme : undefined
}

export const isLinkProtocol = (scheme: string): boolean => linkProtocols.has(scheme)

export function cleanTarget(to: string): string {
  return to.replace(/[\t\n\r]/g, "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "")
}
