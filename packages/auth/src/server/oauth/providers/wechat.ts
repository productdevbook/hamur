import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const wechat: OAuthPreset = {
  name: "wechat",
  record: () => ({
    authorizationURL: "https://open.weixin.qq.com/connect/qrconnect#wechat_redirect",
    tokenURL: "https://api.weixin.qq.com/sns/oauth2/access_token",
    scope: ["snsapi_login"],
    clientIdParam: "appid",
    tokenAuth: "client_secret_post",
    pkce: false,
    // WeChat takes the code exchange as a GET with appid and secret in the query, and answers errors with 200 and errcode.
    tokenRequest: ({ event, url, body }) => {
      const target = new URL(url)
      for (const [key, value] of [
        ["appid", body.get("appid")],
        ["secret", body.get("client_secret")],
        ["code", body.get("code")],
        ["grant_type", "authorization_code"],
      ] as const)
        target.searchParams.set(key, value ?? "")
      return providerJSON(event, target.href, { headers: { accept: "application/json" } }, "token request")
    },
    profile: ({ event, tokens }) => {
      const target = new URL("https://api.weixin.qq.com/sns/userinfo")
      target.searchParams.set("access_token", tokens.access_token)
      target.searchParams.set("openid", typeof tokens.openid === "string" ? tokens.openid : "")
      return providerJSON(event, target.href, { headers: { accept: "application/json" } }, "user request")
    },
    mapUser: (profile) => userOf(typeof profile.openid === "string" ? profile : undefined),
  }),
}

/** Sign in with WeChat (website QR login; the client id is the AppID); `user` is `sns/userinfo` (`openid`, `unionid`, `nickname`, …). */
export function oauthWeChat(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(wechat, options)
}
