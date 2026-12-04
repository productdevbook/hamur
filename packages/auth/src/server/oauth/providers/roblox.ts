import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const roblox: OAuthPreset = {
  name: "roblox",
  record: () => ({
    authorizationURL: "https://apis.roblox.com/oauth/v1/authorize",
    tokenURL: "https://apis.roblox.com/oauth/v1/token",
    userURL: "https://apis.roblox.com/oauth/v1/userinfo",
    scope: ["openid", "profile"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Roblox; `user` is the OpenID userinfo. */
export function oauthRoblox(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(roblox, options)
}
