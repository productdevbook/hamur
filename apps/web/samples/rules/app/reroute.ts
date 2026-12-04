const slugs: Record<string, string> = { "/de/ueber-uns": "/about", "/fr/a-propos": "/about" }

export function input(url: URL): string | undefined {
  return slugs[url.pathname]
}

export function output(url: URL): string | undefined {
  const match = /^\/tenants\/[^/]+(\/.*)$/.exec(url.pathname)
  if (match) return match[1] + url.search
}
