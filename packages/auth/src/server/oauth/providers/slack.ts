import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const slack: OAuthPreset = {
  name: "slack",
  record: () => ({
    authorizationURL: "https://slack.com/openid/connect/authorize",
    tokenURL: "https://slack.com/api/openid.connect.token",
    scope: ["openid", "email", "profile"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://slack.com/api/openid.connect.userInfo",
        { method: "POST", headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/json" } },
        "user request",
      ),
    // The Web API answers a failure with 200 and { ok: false, error }.
    mapUser: (profile) => userOf(profile.ok === true ? profile : undefined),
  }),
}

/** Sign in with Slack; `user` is the OpenID userinfo. */
export function oauthSlack(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(slack, options)
}
