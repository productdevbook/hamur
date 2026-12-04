import { setTrustedTypesPolicy } from "@solidjs/web"

type PolicyFactory = {
  createPolicy(name: string, rules: { createHTML(html: string): string }): { createHTML(html: string): unknown }
}

let trusted = false

/** Under `server.csp.trustedTypes`, Solid writes its compiled templates through `solid-trusted-html` (`Adapter.trustedTypesPolicies`); called before the first `render` or `hydrate`. */
export function trustTemplates(): void {
  if (trusted || (import.meta as { trustedTypes?: boolean }).trustedTypes !== true) return
  const factory = (globalThis as { trustedTypes?: PolicyFactory }).trustedTypes
  if (!factory) return
  trusted = true
  setTrustedTypesPolicy(factory.createPolicy("solid-trusted-html", { createHTML: (html) => html }))
}
