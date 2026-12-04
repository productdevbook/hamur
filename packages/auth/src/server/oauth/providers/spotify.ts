import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const spotify: OAuthPreset = {
  name: "spotify",
  record: () => ({
    authorizationURL: "https://accounts.spotify.com/authorize",
    tokenURL: "https://accounts.spotify.com/api/token",
    userURL: "https://api.spotify.com/v1/me",
    scope: ["user-read-email"],
    tokenAuth: "client_secret_basic",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Spotify; `user` is the `GET /v1/me` profile. */
export function oauthSpotify(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(spotify, options)
}
