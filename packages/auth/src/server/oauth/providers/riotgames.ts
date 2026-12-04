import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const riotgames: OAuthPreset = {
  name: "riotgames",
  record: () => ({
    authorizationURL: "https://auth.riotgames.com/authorize",
    tokenURL: "https://auth.riotgames.com/token",
    userURL: "https://americas.api.riotgames.com/riot/account/v1/accounts/me",
    scope: ["openid"],
    tokenAuth: "client_secret_basic",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with RiotGames; `user` is the Riot account (`puuid`, `gameName`, `tagLine`). */
export function oauthRiotGames(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(riotgames, options)
}
