import type { HandlerContext } from "hamur/server"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const x: OAuthPreset = {
  name: "x",
  record: () => ({
    authorizationURL: "https://x.com/i/oauth2/authorize",
    tokenURL: "https://api.x.com/2/oauth2/token",
    userURL: "https://api.x.com/2/users/me?user.fields=profile_image_url,verified",
    scope: ["users.read", "tweet.read"],
    tokenAuth: "client_secret_basic",
    mapUser: (profile) => userOf(profile.data),
  }),
}

/** Sign in with X; `user` is the `data` of `GET /2/users/me`. */
export function oauthX(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(x, options)
}
