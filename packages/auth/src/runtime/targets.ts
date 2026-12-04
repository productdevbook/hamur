/** A path on this origin: `/` and then not `/` or `\`, so no scheme and no host; no control character, which a browser drops before it reads the URL. */
export function isAppPath(value: unknown): value is string {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) && !/[\x00-\x1f\x7f]/.test(value)
}

/** `auth.redirect.login` with `redirect=<the app path asked for>` added to its query. */
export function loginTarget(login: string, path: string): string {
  return `${login}?redirect=${encodeURIComponent(path)}`
}
