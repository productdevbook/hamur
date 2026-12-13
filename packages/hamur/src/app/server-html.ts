import { trustedHTML, type TrustedHTML } from "./trusted.ts"

/** Writes server HTML into a wrapper element through the Trusted Types policy; for a client that has no child nodes of its own to patch. */
export function setServerHTML(node: Element, html: string | TrustedHTML): void {
  node.innerHTML = trustedHTML(String(html)) as string
}

/** Empty HTML through the Trusted Types policy, for a library that assigns `dangerouslySetInnerHTML` to a new element itself. */
export function emptyServerHTML(): string | TrustedHTML {
  return trustedHTML("")
}
