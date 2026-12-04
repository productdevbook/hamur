import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const strava: OAuthPreset = {
  name: "strava",
  record: () => ({
    authorizationURL: "https://www.strava.com/oauth/authorize",
    tokenURL: "https://www.strava.com/oauth/token",
    userURL: "https://www.strava.com/api/v3/athlete",
    scope: ["read"],
    scopeSeparator: ",",
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Strava; `user` is the `GET /athlete` profile. */
export function oauthStrava(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(strava, options)
}
