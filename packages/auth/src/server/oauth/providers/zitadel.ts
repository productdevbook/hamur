import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface ZitadelConfig {
  /** The instance, `example.zitadel.cloud`; required. */
  domain?: string
}

export const zitadel: OAuthPreset<ZitadelConfig> = {
  name: "zitadel",
  record: (config) => {
    const base = originOf(requireKey("zitadel", config, "domain"))
    return {
      authorizationURL: `${base}/oauth/v2/authorize`,
      tokenURL: `${base}/oauth/v2/token`,
      userURL: `${base}/oidc/v1/userinfo`,
      scope: ["openid", "profile", "email"],
      tokenAuth: "client_secret_basic",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Zitadel; `user` is the OpenID userinfo. */
export function oauthZitadel(
  options: OAuthPresetOptions & ZitadelConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(zitadel, options)
}
