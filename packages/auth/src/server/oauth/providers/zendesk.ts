import type { HandlerContext } from "hamur/server"
import { presetHandler, requireKey, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface ZendeskConfig {
  /** The account's subdomain, `example` for `example.zendesk.com`; required. */
  subdomain?: string
}

export const zendesk: OAuthPreset<ZendeskConfig> = {
  name: "zendesk",
  record: (config) => {
    const base = `https://${encodeURIComponent(requireKey("zendesk", config, "subdomain"))}.zendesk.com`
    return {
      authorizationURL: `${base}/oauth/authorizations/new`,
      tokenURL: `${base}/oauth/tokens`,
      userURL: `${base}/api/v2/users/me`,
      scope: ["read"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => userOf(profile.user),
    }
  },
}

/** Sign in with Zendesk; `user` is the `user` of `GET /api/v2/users/me`. */
export function oauthZendesk(
  options: OAuthPresetOptions & ZendeskConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(zendesk, options)
}
