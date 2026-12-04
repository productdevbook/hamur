import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const linkedin: OAuthPreset = {
  name: "linkedin",
  record: () => ({
    authorizationURL: "https://www.linkedin.com/oauth/v2/authorization",
    tokenURL: "https://www.linkedin.com/oauth/v2/accessToken",
    userURL: "https://api.linkedin.com/v2/userinfo",
    scope: ["openid", "profile", "email"],
    tokenAuth: "client_secret_post",
    pkce: false,
    mapUser: (profile) => profile,
  }),
}

/** Sign in with LinkedIn; `user` is the OpenID userinfo. */
export function oauthLinkedIn(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(linkedin, options)
}
