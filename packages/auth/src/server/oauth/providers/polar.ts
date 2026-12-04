import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const polar: OAuthPreset = {
  name: "polar",
  record: () => ({
    authorizationURL: "https://polar.sh/oauth2/authorize",
    tokenURL: "https://api.polar.sh/v1/oauth2/token",
    userURL: "https://api.polar.sh/v1/oauth2/userinfo",
    scope: ["openid", "email"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Polar; `user` is the OpenID userinfo. */
export function oauthPolar(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(polar, options)
}
