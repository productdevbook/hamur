import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface SalesforceConfig {
  /** `https://test.salesforce.com` for a sandbox, or the My Domain URL; default `https://login.salesforce.com`. */
  baseURL?: string
}

export const salesforce: OAuthPreset<SalesforceConfig> = {
  name: "salesforce",
  record: ({ baseURL = "https://login.salesforce.com" }) => {
    const base = originOf(baseURL)
    return {
      authorizationURL: `${base}/services/oauth2/authorize`,
      tokenURL: `${base}/services/oauth2/token`,
      userURL: `${base}/services/oauth2/userinfo`,
      scope: ["openid", "profile", "email"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Salesforce; `user` is the OpenID userinfo. */
export function oauthSalesforce(
  options: OAuthPresetOptions & SalesforceConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(salesforce, options)
}
