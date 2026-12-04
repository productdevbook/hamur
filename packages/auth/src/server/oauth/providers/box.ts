import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const box: OAuthPreset = {
  name: "box",
  record: () => ({
    authorizationURL: "https://account.box.com/api/oauth2/authorize",
    tokenURL: "https://api.box.com/oauth2/token",
    userURL: "https://api.box.com/2.0/users/me",
    scope: [],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Box; `user` is the `GET /users/me` profile. */
export function oauthBox(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(box, options)
}
