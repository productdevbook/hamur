import { DiagnosticError } from "hamur/server/internal"
import type { CookieOptions } from "hamur/server"

export interface FlowCookie {
  name: string
  options: Omit<CookieOptions, "maxAge" | "expires">
}

/**
 * The flow cookie of `route`, `__Host-hamur-<flow>-<first 16 hex of SHA-256(route)>` on `Path=/`, so a sibling
 * subdomain cannot plant it; under `hamur dev` on plain http it is `hamur-<flow>-<h>` without `Secure`, which a `form_post` flow cannot use.
 * An OAuth flow is `SameSite=Lax` (`None` for `form_post`), a WebAuthn one `Strict`.
 */
export async function flowCookie(options: {
  dev: boolean
  protocol: string
  route: string
  formPost: boolean
  flow?: "oauth" | "webauthn"
}): Promise<FlowCookie> {
  const flow = options.flow ?? "oauth"
  const plainDev = options.dev && options.protocol === "http:"
  if (options.formPost && plainDev) {
    throw new DiagnosticError(
      "HAMUR_E5113",
      '@hamur/auth: oauthHandler with responseMode "form_post" needs https under hamur dev: its flow cookie is SameSite=None, which a browser drops without Secure; set devServer.https',
    )
  }
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(options.route)))
  const hash = Array.from(digest.subarray(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("")
  return {
    name: `${plainDev ? "" : "__Host-"}hamur-${flow}-${hash}`,
    options: {
      path: "/",
      httpOnly: true,
      secure: !plainDev,
      sameSite: flow === "webauthn" ? "strict" : options.formPost ? "none" : "lax",
    },
  }
}
