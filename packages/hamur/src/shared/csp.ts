const JAVASCRIPT_TYPES = new Set([
  "application/ecmascript",
  "application/javascript",
  "application/x-ecmascript",
  "application/x-javascript",
  "text/ecmascript",
  "text/javascript",
  "text/javascript1.0",
  "text/javascript1.1",
  "text/javascript1.2",
  "text/javascript1.3",
  "text/javascript1.4",
  "text/javascript1.5",
  "text/jscript",
  "text/livescript",
  "text/x-ecmascript",
  "text/x-javascript",
])

/** A `<script>` of this `type` runs (absent, `module`, `importmap` or a JavaScript MIME type), so a policy must allow its text. */
export function isExecutedScriptType(type: string | undefined): boolean {
  if (type === undefined) return true
  const value = type.trim().toLowerCase()
  return value === "" || value === "module" || value === "importmap" || JAVASCRIPT_TYPES.has(value)
}

/** The CSP source `'sha256-<base64>'` of an inline script's text, as the browser hashes it. */
export async function cspHash(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  let binary = ""
  for (const byte of digest) binary += String.fromCharCode(byte)
  return `'sha256-${btoa(binary)}'`
}

/**
 * A `<link>` that a nonce-checked directive governs: `stylesheet` (`style-src`), `modulepreload` (`script-src`), and
 * `preload` as `style` or `script`. `prefetch` falls under `default-src`, which holds no nonce.
 */
export function linkTakesNonce(rel: string, as = ""): boolean {
  const rels = rel.toLowerCase().split(/\s+/)
  if (rels.includes("stylesheet") || rels.includes("modulepreload")) return true
  const destination = as.trim().toLowerCase()
  return rels.includes("preload") && (destination === "style" || destination === "script")
}

export type CrossOrigin = "anonymous" | "use-credentials"

/** What a tag that loads one of Hamur's own files may carry besides its URL. */
export interface AssetAttributes {
  nonce?: string
  integrity?: string
  crossOrigin?: CrossOrigin | false
}

/**
 * The `nonce`, `integrity` and `crossorigin` of a Hamur script (`rel` undefined) or link, in that order; they go on the
 * same tags, so a link that `linkTakesNonce` refuses gets none.
 */
export function assetAttributes(
  rel: string | undefined,
  as: string | undefined,
  { nonce, integrity, crossOrigin }: AssetAttributes,
): Array<[string, string]> {
  if (rel !== undefined && !linkTakesNonce(rel, as)) return []
  const attributes: Array<[string, string]> = []
  if (nonce) attributes.push(["nonce", nonce])
  if (integrity) attributes.push(["integrity", integrity])
  if (crossOrigin) attributes.push(["crossorigin", crossOrigin])
  return attributes
}

/** `assetAttributes` on an element the client adds; the nonce goes through `.nonce`, which the browser keeps after hiding the attribute. */
export function setAssetAttributes(element: HTMLLinkElement, attributes: AssetAttributes): void {
  for (const [name, value] of assetAttributes(element.rel, element.as, attributes)) {
    if (name === "nonce") element.nonce = value
    else element.setAttribute(name, value)
  }
}

/** The nonce of `<meta property="csp-nonce">`, read as `.nonce` since a browser empties the parsed attribute; `undefined` without one. */
export function cspNonce(
  root: { querySelectorAll(selector: string): ArrayLike<object> } = document,
): string | undefined {
  return (root.querySelectorAll('meta[property="csp-nonce"]')[0] as { nonce?: string } | undefined)?.nonce || undefined
}
