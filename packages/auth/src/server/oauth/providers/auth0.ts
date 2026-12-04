import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface Auth0Config {
  /** The tenant's domain, `example.us.auth0.com` or a custom domain; required. */
  domain?: string
}

export const auth0: OAuthPreset<Auth0Config> = {
  name: "auth0",
  record: (config) => {
    const base = originOf(requireKey("auth0", config, "domain"))
    return {
      authorizationURL: `${base}/authorize`,
      tokenURL: `${base}/oauth/token`,
      userURL: `${base}/userinfo`,
      scope: ["openid", "profile", "email"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Auth0; `user` is the OpenID userinfo. */
export function oauthAuth0(
  options: OAuthPresetOptions & Auth0Config,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(auth0, options)
}
