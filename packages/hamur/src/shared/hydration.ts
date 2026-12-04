/** `devServer.hydrationMismatch`. */
export type HydrationMismatchMode = "overlay" | "console" | false

/** One hydration mismatch, as `reportHydrationMismatch` takes it and the page's `hydration` message carries it. */
export interface HydrationMismatch {
  /** The component's name, or the route name when the library gives none. */
  component: string
  /** The node's path from the app root: `#__hamur > main > p:nth-of-type(2)`. */
  path: string
  /** The server markup of that node. */
  server: string
  /** What the client rendered there. */
  client: string
  /** `app/pages/index.tsx:12:5`, from `data-hamur-src` of the node or an ancestor. */
  file?: string
  /** The library's own first sentence with its code (`NG0500: During hydration …`), cut at `HYDRATION_REASON_MAX`. */
  reason?: string
  /** Filled by the reporter: the current route name. */
  route?: string
}

/** The runner drops a `hydration` message over this many bytes; a page cuts `server` and `client` at `HYDRATION_MARKUP_MAX`. */
export const HYDRATION_MAX_BYTES = 64 * 1024
export const HYDRATION_MARKUP_MAX = 8_000
export const HYDRATION_REASON_MAX = 500

export function isHydrationMismatchMode(value: unknown): value is HydrationMismatchMode {
  return value === "overlay" || value === "console" || value === false
}

/** A page's `hydration` message when it has the shape of `HydrationMismatch`; anything else is `undefined`. */
export function hydrationMessage(message: unknown): HydrationMismatch | undefined {
  if (typeof message !== "object" || message === null) return undefined
  const { component, path, server, client, file, route, reason } = message as Record<string, unknown>
  if (
    typeof component !== "string" ||
    typeof path !== "string" ||
    typeof server !== "string" ||
    typeof client !== "string"
  )
    return undefined
  if (
    (file !== undefined && typeof file !== "string") ||
    (route !== undefined && typeof route !== "string") ||
    (reason !== undefined && typeof reason !== "string")
  )
    return undefined
  return {
    component,
    path,
    server,
    client,
    ...(file === undefined ? {} : { file }),
    ...(reason === undefined ? {} : { reason }),
    ...(route === undefined ? {} : { route }),
  }
}
