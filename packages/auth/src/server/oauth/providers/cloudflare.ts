import { DiagnosticError } from "hamur/server/internal"
import type { HandlerContext } from "hamur/server"
import { presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"
import { HAMUR_E5131 } from "../../../diagnostics/HAMUR_E5131.ts"

export interface CloudflareConfig {
  /** The Zero Trust team name, `example` for `example.cloudflareaccess.com`; required. */
  teamName?: string
}

export const cloudflare: OAuthPreset<CloudflareConfig & { clientId?: unknown }> = {
  name: "cloudflare",
  record: (config) => {
    if (typeof config.clientId !== "string" || config.clientId === "") {
      throw new DiagnosticError(HAMUR_E5131, {
        subject: "@hamur/auth: oauthCloudflare",
        requirement: "auth.oauth.cloudflare.clientId as text: Cloudflare Access puts it in its URLs",
      })
    }
    const base = `https://${encodeURIComponent(requireKey("cloudflare", config, "teamName"))}.cloudflareaccess.com/cdn-cgi/access/sso/oidc/${encodeURIComponent(config.clientId)}`
    return {
      authorizationURL: `${base}/authorization`,
      tokenURL: `${base}/token`,
      userURL: `${base}/userinfo`,
      scope: ["openid", "email", "profile"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in through Cloudflare Access (an OIDC SaaS application); `user` is the OpenID userinfo. */
export function oauthCloudflare(
  options: OAuthPresetOptions & CloudflareConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(cloudflare, options)
}
