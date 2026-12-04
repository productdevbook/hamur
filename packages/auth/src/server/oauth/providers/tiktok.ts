import type { HandlerContext } from "hamur/server"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const tiktok: OAuthPreset = {
  name: "tiktok",
  record: () => ({
    authorizationURL: "https://www.tiktok.com/v2/auth/authorize/",
    tokenURL: "https://open.tiktokapis.com/v2/oauth/token/",
    userURL: "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name",
    scope: ["user.info.basic"],
    scopeSeparator: ",",
    clientIdParam: "client_key",
    tokenAuth: "client_secret_post",
    pkce: false,
    mapUser: (profile) => userOf(profile.data?.user),
  }),
}

/** Sign in with TikTok (Login Kit for web; the client id is the app's client key); `user` is `data.user` of `GET /v2/user/info/`. */
export function oauthTikTok(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(tiktok, options)
}
