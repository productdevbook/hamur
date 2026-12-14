/** `url` with `pairs` (`key=value`) set in its query: a key it already has is replaced, the others stay as they are. */
export function setQuery(url: string, pairs: string[]): string {
  const at = url.indexOf("?")
  const base = at === -1 ? url : url.slice(0, at)
  const keys = new Set(pairs.map((pair) => pair.split("=", 1)[0]))
  const kept =
    at === -1
      ? []
      : url
          .slice(at + 1)
          .split("&")
          .filter((pair) => pair !== "" && !keys.has(pair.split("=", 1)[0]))
  const all = [...kept, ...pairs]
  return all.length ? `${base}?${all.join("&")}` : base
}
