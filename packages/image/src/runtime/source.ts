export const REMOTE = /^https?:\/\//i

/** A local `src` as the path below the source dir: no `app.baseURL`, query, hash or leading slash. */
export function localPath(src: string, baseURL: string): string {
  let path = src.split(/[?#]/, 1)[0]!
  if (baseURL !== "/" && path.startsWith(baseURL)) path = path.slice(baseURL.length)
  return path.replace(/^\/+/, "")
}
