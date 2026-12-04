import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const google: OAuthPreset = {
  name: "google",
  record: () => ({
    authorizationURL: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenURL: "https://oauth2.googleapis.com/token",
    userURL: "https://openidconnect.googleapis.com/v1/userinfo",
    scope: ["openid", "email", "profile"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Google; `user` is the OpenID userinfo (`sub`, `email`, `name`, …). */
export function oauthGoogle(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(google, options)
}
