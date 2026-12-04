import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const battledotnet: OAuthPreset = {
  name: "battledotnet",
  record: () => ({
    authorizationURL: "https://oauth.battle.net/authorize",
    tokenURL: "https://oauth.battle.net/token",
    userURL: "https://oauth.battle.net/userinfo",
    scope: ["openid"],
    tokenAuth: "client_secret_basic",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with BattleDotNet; `user` is the OpenID userinfo (`id`, `battletag`). */
export function oauthBattleDotNet(
  options: OAuthPresetOptions,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(battledotnet, options)
}
