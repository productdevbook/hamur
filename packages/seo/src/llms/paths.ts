/** `/` is `/index.md`, a trailing slash is dropped, so `/docs/` is `/docs.md`. */
export const markdownPath = (path: string): string => (path === "/" ? "/index.md" : `${path.replace(/\/+$/, "")}.md`)

/** The page path a `<path>.md` request stands for; `undefined` for a path that does not end in `.md`. */
export function pageOfMarkdown(path: string): string | undefined {
  if (!path.endsWith(".md") || path.endsWith("/.md")) return undefined
  const page = path.slice(0, -3)
  return page === "/index" ? "/" : page
}

/** Whether an `Accept` header names `text/markdown` with a higher quality than `text/html`, or names no `text/html`. */
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false
  const quality = new Map<string, number>()
  for (const part of accept.split(",")) {
    const [type = "", ...params] = part.split(";").map((piece) => piece.trim())
    const q = params.map((param) => /^q\s*=\s*([\d.]+)$/i.exec(param)?.[1]).find((value) => value !== undefined)
    const value = q === undefined ? 1 : Number(q)
    const name = type.toLowerCase()
    quality.set(name, Math.max(quality.get(name) ?? 0, Number.isNaN(value) ? 0 : value))
  }
  const markdown = quality.get("text/markdown") ?? 0
  const html = quality.get("text/html")
  return markdown > 0 && (html === undefined || markdown > html)
}

/** The pathname below `app.baseURL`, `undefined` outside it. */
export function pathBelow(pathname: string, baseURL: string): string | undefined {
  const base = baseURL.replace(/\/+$/, "")
  if (base === "") return pathname
  if (pathname === base) return "/"
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : undefined
}
