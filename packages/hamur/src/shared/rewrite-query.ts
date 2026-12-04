/** The query of a rewrite target is the request's `search` with the target's own keys set over it. */
export function rewriteQuery(target: string, search: string): string {
  const at = target.indexOf("?")
  if (at === -1) return `${target}${search}`
  const params = new URLSearchParams(search)
  const own = new URLSearchParams(target.slice(at + 1))
  for (const name of new Set(own.keys())) params.delete(name)
  for (const [name, value] of own) params.append(name, value)
  const query = params.toString()
  return `${target.slice(0, at)}${query ? `?${query}` : ""}`
}
