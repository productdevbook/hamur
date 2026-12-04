import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const facebook: OAuthPreset = {
  name: "facebook",
  record: () => ({
    authorizationURL: "https://www.facebook.com/dialog/oauth",
    tokenURL: "https://graph.facebook.com/oauth/access_token",
    userURL: "https://graph.facebook.com/me?fields=id,name,email,picture",
    scope: ["public_profile", "email"],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Facebook; `user` is the Graph `GET /me` profile with `id`, `name`, `email` and `picture`. */
export function oauthFacebook(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(facebook, options)
}
