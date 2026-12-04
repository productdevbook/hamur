export function input(url: URL): string | void {
  if (url.pathname === "/boom") throw new Error("input refused /boom")
  if (url.pathname === "/de/ueber-uns") return "/about"
  if (url.pathname === "/a") return "/tenants/acme/a"
}

export function output(url: URL): string | void {
  const match = /^\/tenants\/[^/]+(\/.*)$/.exec(url.pathname)
  if (match) return match[1] + url.search
}
