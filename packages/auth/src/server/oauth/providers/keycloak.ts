import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface KeycloakConfig {
  /** The Keycloak server, `https://sso.example.com`; required. */
  serverURL?: string
  /** The realm; required. */
  realm?: string
}

export const keycloak: OAuthPreset<KeycloakConfig> = {
  name: "keycloak",
  record: (config) => {
    const base = `${originOf(requireKey("keycloak", config, "serverURL"))}/realms/${encodeURIComponent(requireKey("keycloak", config, "realm"))}/protocol/openid-connect`
    return {
      authorizationURL: `${base}/auth`,
      tokenURL: `${base}/token`,
      userURL: `${base}/userinfo`,
      scope: ["openid"],
      tokenAuth: "client_secret_basic",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Keycloak; `user` is the OpenID userinfo. */
export function oauthKeycloak(
  options: OAuthPresetOptions & KeycloakConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(keycloak, options)
}
