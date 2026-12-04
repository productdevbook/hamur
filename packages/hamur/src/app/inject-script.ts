import { cspNonce } from "../shared/csp.ts"
import { trustedAttribute } from "./trusted.ts"

/**
 * A `<script>` with `attributes` appended to `document.head`; each value goes through the `hamur` Trusted Types
 * policy where the browser asks for one (`src`, an `on*` handler), and the nonce of the `csp-nonce` meta is set as `.nonce`.
 */
export function injectScript(attributes: Record<string, string | true>): HTMLScriptElement {
  const script = document.createElement("script")
  for (const [name, value] of Object.entries(attributes)) {
    if (name.toLowerCase() === "nonce") continue
    script.setAttribute(name, trustedAttribute("script", name, value === true ? "" : value) as string)
  }
  const nonce = cspNonce(document.head)
  if (nonce) script.nonce = nonce
  document.head.append(script)
  return script
}
