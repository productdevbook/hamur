import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const hubspot: OAuthPreset = {
  name: "hubspot",
  record: () => ({
    authorizationURL: "https://app.hubspot.com/oauth/authorize",
    tokenURL: "https://api.hubapi.com/oauth/v1/token",
    scope: ["oauth"],
    tokenAuth: "client_secret_post",
    pkce: false,
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        `https://api.hubapi.com/oauth/v1/access-tokens/${encodeURIComponent(tokens.access_token)}`,
        { headers: { accept: "application/json" } },
        "user request",
      ),
    mapUser: (profile) => profile,
  }),
}

/** Sign in with HubSpot; `user` is the access token's metadata (`user`, `user_id`, `hub_id`, `hub_domain`, …). */
export function oauthHubSpot(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(hubspot, options)
}
