import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const livechat: OAuthPreset = {
  name: "livechat",
  record: () => ({
    authorizationURL: "https://accounts.livechat.com/",
    tokenURL: "https://accounts.livechat.com/v2/token",
    userURL: "https://accounts.livechat.com/v2/accounts/me",
    scope: [],
    tokenAuth: "client_secret_post",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with LiveChat; `user` is the `GET /v2/accounts/me` account. */
export function oauthLiveChat(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(livechat, options)
}
