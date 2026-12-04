import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

/** Instagram documents its answers wrapped as `{ data: [ … ] }`; a flat answer is taken as it is. */
const unwrap = (answer: Record<string, unknown>): unknown => (Array.isArray(answer.data) ? answer.data[0] : answer)

export const instagram: OAuthPreset = {
  name: "instagram",
  record: () => ({
    authorizationURL: "https://www.instagram.com/oauth/authorize",
    tokenURL: "https://api.instagram.com/oauth/access_token",
    scope: ["instagram_business_basic"],
    tokenAuth: "client_secret_post",
    pkce: false,
    tokenRequest: async ({ event, url, headers, body }) =>
      userOf(unwrap(await providerJSON(event, url, { method: "POST", headers, body }, "token request"))),
    // graph.instagram.com documents the token as the access_token query parameter.
    profile: ({ event, tokens }) => {
      const target = new URL("https://graph.instagram.com/me")
      target.searchParams.set("fields", "user_id,username,name,account_type,profile_picture_url")
      target.searchParams.set("access_token", tokens.access_token)
      return providerJSON(event, target.href, { headers: { accept: "application/json" } }, "user request")
    },
    mapUser: (profile) => userOf(unwrap(profile)),
  }),
}

/** Sign in with Instagram (Instagram API with Instagram Login); `user` is the Graph `GET /me` profile. */
export function oauthInstagram(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(instagram, options)
}
