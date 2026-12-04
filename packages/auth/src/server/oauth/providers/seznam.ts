import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const seznam: OAuthPreset = {
  name: "seznam",
  record: () => ({
    authorizationURL: "https://login.szn.cz/api/v1/oauth/auth",
    tokenURL: "https://login.szn.cz/api/v1/oauth/token",
    userURL: "https://login.szn.cz/api/v1/user",
    scope: ["identity"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Seznam; `user` is the `GET /api/v1/user` profile. */
export function oauthSeznam(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(seznam, options)
}
