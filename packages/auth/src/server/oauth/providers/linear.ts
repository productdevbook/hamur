import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const linear: OAuthPreset = {
  name: "linear",
  record: () => ({
    authorizationURL: "https://linear.app/oauth/authorize",
    tokenURL: "https://api.linear.app/oauth/token",
    scope: ["read"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://api.linear.app/graphql",
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${tokens.access_token}`,
            accept: "application/json",
            "content-type": "application/json",
          },
          body: JSON.stringify({ query: "{ viewer { id name displayName email avatarUrl } }" }),
        },
        "user request",
      ),
    mapUser: (profile) => userOf(profile.data?.viewer),
  }),
}

/** Sign in with Linear; `user` is the GraphQL `viewer` (`id`, `name`, `displayName`, `email`, `avatarUrl`). */
export function oauthLinear(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(linear, options)
}
