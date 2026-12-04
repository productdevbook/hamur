import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface XsuaaConfig {
  /** The service's `url` without the scheme, `example.authentication.eu10.hana.ondemand.com`; required. */
  domain?: string
}

export const xsuaa: OAuthPreset<XsuaaConfig> = {
  name: "xsuaa",
  record: (config) => {
    const base = originOf(requireKey("xsuaa", config, "domain"))
    return {
      authorizationURL: `${base}/oauth/authorize`,
      tokenURL: `${base}/oauth/token`,
      userURL: `${base}/userinfo`,
      scope: ["openid"],
      tokenAuth: "client_secret_basic",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with SAP BTP's XSUAA; `user` is the OpenID userinfo. */
export function oauthXsuaa(
  options: OAuthPresetOptions & XsuaaConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(xsuaa, options)
}
