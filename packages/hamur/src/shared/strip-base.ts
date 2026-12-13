/** The pathname below `baseURL` (always starting with `/`), or undefined when it lies outside it. */
export function stripBase(pathname: string, baseURL: string): string | undefined {
  const base = baseURL.replace(/\/+$/, "")
  if (base === "") return pathname
  if (pathname === base) return "/"
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : undefined
}
