import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const github: OAuthPreset = {
  name: "github",
  record: () => ({
    authorizationURL: "https://github.com/login/oauth/authorize",
    tokenURL: "https://github.com/login/oauth/access_token",
    scope: [],
    tokenAuth: "client_secret_post",
    // The REST API refuses a request without a User-Agent, which fetch on Workers does not send.
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://api.github.com/user",
        {
          headers: {
            authorization: `Bearer ${tokens.access_token}`,
            accept: "application/vnd.github+json",
            "user-agent": "hamur-auth",
          },
        },
        "user request",
      ),
    mapUser: (profile) => profile,
  }),
}

/** Sign in with GitHub; `user` is the `GET /user` profile. */
export function oauthGitHub(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(github, options)
}
