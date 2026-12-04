import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface AuthentikConfig {
  /** The authentik server, `auth.example.com`; required. */
  domain?: string
}

export const authentik: OAuthPreset<AuthentikConfig> = {
  name: "authentik",
  record: (config) => {
    const base = originOf(requireKey("authentik", config, "domain"))
    return {
      authorizationURL: `${base}/application/o/authorize/`,
      tokenURL: `${base}/application/o/token/`,
      userURL: `${base}/application/o/userinfo/`,
      scope: ["openid", "profile", "email"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Authentik; `user` is the OpenID userinfo. */
export function oauthAuthentik(
  options: OAuthPresetOptions & AuthentikConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(authentik, options)
}
