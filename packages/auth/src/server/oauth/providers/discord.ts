import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const discord: OAuthPreset = {
  name: "discord",
  record: () => ({
    authorizationURL: "https://discord.com/oauth2/authorize",
    tokenURL: "https://discord.com/api/oauth2/token",
    userURL: "https://discord.com/api/users/@me",
    scope: ["identify", "email"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Discord; `user` is the `GET /users/@me` profile. */
export function oauthDiscord(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(discord, options)
}
