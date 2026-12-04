import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const kick: OAuthPreset = {
  name: "kick",
  record: () => ({
    authorizationURL: "https://id.kick.com/oauth/authorize",
    tokenURL: "https://id.kick.com/oauth/token",
    scope: ["user:read"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://api.kick.com/public/v1/users",
        { headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/json" } },
        "user request",
      ),
    mapUser: (profile) => userOf(profile.data?.[0]),
  }),
}

/** Sign in with Kick; `user` is the first of `GET /public/v1/users`'s `data`. */
export function oauthKick(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(kick, options)
}
