import { slashForm } from "hamur/server/internal"

/** A path without the slashes at its end, as an entry's `path` and a redirect's paths are stored and compared; the root is `/`. */
export function withoutSlash(path: string): string {
  let end = path.length
  while (end > 1 && path[end - 1] === "/") end--
  return path.slice(0, end)
}

/** A path of the site in the form `app.trailingSlash` answers with. */
export const answeredForm = (path: string, trailingSlash: string | undefined): string =>
  trailingSlash === "always" ? (slashForm(path, "/") ?? path) : path

/** A URL path as an entry's `path` is written, or as it is when it is not valid percent-encoded text. */
export function decodedPath(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

/** An entry's path as a URL path: a `?` or a `#` in it starts no query and no fragment. */
export const urlPath = (path: string) => path.toWellFormed().split("/").map(encodeURIComponent).join("/")

/** A target's path, query and fragment. */
export function partsOf(target: string): { path: string; query: string; fragment: string } {
  const [, path, query, fragment] = /^([^?#]*)(\?[^#]*)?(#.*)?$/s.exec(target)!
  return { path: path!, query: query ?? "", fragment: fragment ?? "" }
}

const DOT = /^(?:\.|%2e)$/i
const DOTS = /^(?:\.|%2e){2}$/i

/** A URL path as a browser asks for it (`\` is `/`, `.` and `..` segments are resolved), without the slashes at its end. */
export function resolvedPath(path: string): string {
  const resolved: string[] = []
  for (const segment of path.replaceAll("\\", "/").split("/").slice(1)) {
    if (DOTS.test(segment)) resolved.pop()
    else if (!DOT.test(segment)) resolved.push(segment)
  }
  return withoutSlash(`/${resolved.join("/")}`)
}

/** A target with its path resolved, its query and fragment as they are. */
export function resolvedTarget(target: string): string {
  const { path, query, fragment } = partsOf(target)
  return `${resolvedPath(path)}${query}${fragment}`
}
