export function withoutHash(href: string): string {
  const at = href.indexOf("#")
  return at < 0 ? href : href.slice(0, at)
}
