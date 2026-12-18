const INTERNAL = /^\/(?!\/)/

/** An `href` that is an app path (`/…`, not `//…`), which `MarkdownRenderer` writes as `Link`. */
export const isInternal = (href: unknown): href is string => typeof href === "string" && INTERNAL.test(href)
