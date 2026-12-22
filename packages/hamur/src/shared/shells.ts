import type { RouteRuleTable } from "./route-rules.ts"

/** A place of a shell that a request fills in the same answer: a deferred value by its `$Q` id and where its load returns it, or its lazy read (`read`) stands, or a server island by its element's `uid`. */
export type ShellHole =
  | { kind: "deferred"; id: number; route: string; key?: string; read?: true }
  | { kind: "server-island"; uid: string; name: string; p?: string }

/** A `prerender: "shell"` page as the build rendered it: the document up to its close, the close, and its holes. */
export interface Shell {
  html: string
  end: string
  holes: ShellHole[]
}

/** `#hamur/shells`, app path (below `app.baseURL`, no trailing slash) to its shell. */
export type ShellTable = Record<string, Shell>

/** `#hamur/shells` holds the placeholder until the prerender has rendered the shells; the text is then the table as JSON. */
export function shellsFrom(text: string): ShellTable {
  return text.startsWith("{") ? (JSON.parse(text) as ShellTable) : {}
}

/** The key of `path` in a `ShellTable`. */
export const shellKey = (path: string): string => path.replace(/(.)\/+$/, "$1")

/** The headers a platform CDN reads before `cache-control` (RFC 9213 and each host's own); a shell answer sends none of them. */
export const CDN_CACHE_HEADERS = [
  "cdn-cache-control",
  "vercel-cdn-cache-control",
  "netlify-cdn-cache-control",
  "cloudflare-cdn-cache-control",
  "surrogate-control",
]

/** Whether a rule of `rules` says `prerender: "shell"`. */
export function hasShellRule(rules: RouteRuleTable | undefined): boolean {
  return Object.values(rules ?? {}).some((value) =>
    (Array.isArray(value) ? value : [value]).some((rule) => rule.prerender === "shell"),
  )
}
