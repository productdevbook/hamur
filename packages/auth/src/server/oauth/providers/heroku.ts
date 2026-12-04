import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const heroku: OAuthPreset = {
  name: "heroku",
  record: () => ({
    authorizationURL: "https://id.heroku.com/oauth/authorize",
    tokenURL: "https://id.heroku.com/oauth/token",
    scope: ["identity"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://api.heroku.com/account",
        {
          headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/vnd.heroku+json; version=3" },
        },
        "user request",
      ),
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Heroku; `user` is the Platform API `GET /account`. */
export function oauthHeroku(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(heroku, options)
}
