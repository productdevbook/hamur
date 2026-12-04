import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const osu: OAuthPreset = {
  name: "osu",
  record: () => ({
    authorizationURL: "https://osu.ppy.sh/oauth/authorize",
    tokenURL: "https://osu.ppy.sh/oauth/token",
    userURL: "https://osu.ppy.sh/api/v2/me",
    scope: ["identify"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Osu; `user` is the `GET /api/v2/me` user. */
export function oauthOsu(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(osu, options)
}
