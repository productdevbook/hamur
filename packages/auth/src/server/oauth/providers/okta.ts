import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface OktaConfig {
  /** The Okta org, `example.okta.com`; required. */
  domain?: string
}

export const okta: OAuthPreset<OktaConfig> = {
  name: "okta",
  record: (config) => {
    const base = originOf(requireKey("okta", config, "domain"))
    return {
      authorizationURL: `${base}/oauth2/v1/authorize`,
      tokenURL: `${base}/oauth2/v1/token`,
      userURL: `${base}/oauth2/v1/userinfo`,
      scope: ["openid", "profile", "email"],
      tokenAuth: "client_secret_basic",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Okta; `user` is the OpenID userinfo. */
export function oauthOkta(
  options: OAuthPresetOptions & OktaConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(okta, options)
}
