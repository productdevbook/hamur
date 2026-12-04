import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface OryConfig {
  /** The project URL, `<slug>.projects.oryapis.com` or a custom domain; required. */
  domain?: string
}

export const ory: OAuthPreset<OryConfig> = {
  name: "ory",
  record: (config) => {
    const base = originOf(requireKey("ory", config, "domain"))
    return {
      authorizationURL: `${base}/oauth2/auth`,
      tokenURL: `${base}/oauth2/token`,
      userURL: `${base}/userinfo`,
      scope: ["openid", "email"],
      tokenAuth: "client_secret_basic",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Ory; `user` is the OpenID userinfo. */
export function oauthOry(
  options: OAuthPresetOptions & OryConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(ory, options)
}
