import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface MastodonConfig {
  /** The instance; default `https://mastodon.social`. */
  baseURL?: string
}

export const mastodon: OAuthPreset<MastodonConfig> = {
  name: "mastodon",
  record: ({ baseURL = "https://mastodon.social" }) => {
    const base = originOf(baseURL)
    return {
      authorizationURL: `${base}/oauth/authorize`,
      tokenURL: `${base}/oauth/token`,
      userURL: `${base}/api/v1/accounts/verify_credentials`,
      scope: ["read:accounts"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Mastodon; `user` is the `verify_credentials` account. */
export function oauthMastodon(
  options: OAuthPresetOptions & MastodonConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(mastodon, options)
}
