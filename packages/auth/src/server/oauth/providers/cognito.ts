import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface CognitoConfig {
  /** The user pool's domain, `example.auth.us-east-1.amazoncognito.com` or a custom one; required. */
  domain?: string
}

export const cognito: OAuthPreset<CognitoConfig> = {
  name: "cognito",
  record: (config) => {
    const base = originOf(requireKey("cognito", config, "domain"))
    return {
      authorizationURL: `${base}/oauth2/authorize`,
      tokenURL: `${base}/oauth2/token`,
      userURL: `${base}/oauth2/userInfo`,
      scope: ["openid", "email", "profile"],
      tokenAuth: "client_secret_basic",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with an Amazon Cognito user pool; `user` is the OpenID userinfo. */
export function oauthCognito(
  options: OAuthPresetOptions & CognitoConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(cognito, options)
}
