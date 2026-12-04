import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const twitch: OAuthPreset = {
  name: "twitch",
  record: () => ({
    authorizationURL: "https://id.twitch.tv/oauth2/authorize",
    tokenURL: "https://id.twitch.tv/oauth2/token",
    scope: ["user:read:email"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens, clientId }) =>
      providerJSON(
        event,
        "https://api.twitch.tv/helix/users",
        {
          headers: {
            authorization: `Bearer ${tokens.access_token}`,
            "client-id": clientId,
            accept: "application/json",
          },
        },
        "user request",
      ),
    mapUser: (profile) => userOf(profile.data?.[0]),
  }),
}

/** Sign in with Twitch; `user` is the first of Helix `GET /users`'s `data`. */
export function oauthTwitch(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(twitch, options)
}
