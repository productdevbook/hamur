import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const line: OAuthPreset = {
  name: "line",
  record: () => ({
    authorizationURL: "https://access.line.me/oauth2/v2.1/authorize",
    tokenURL: "https://api.line.me/oauth2/v2.1/token",
    userURL: "https://api.line.me/v2/profile",
    scope: ["openid", "profile"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Line; `user` is the `GET /v2/profile` profile (`userId`, `displayName`, `pictureUrl`). */
export function oauthLine(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(line, options)
}
