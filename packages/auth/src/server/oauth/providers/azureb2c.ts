import { createError, type HandlerContext } from "hamur/server"
import { idTokenClaims, presetHandler, requireKey, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface AzureB2CConfig {
  /** The tenant name, `contoso` for `contoso.onmicrosoft.com`; required. */
  tenant?: string
  /** The user flow or custom policy, `B2C_1_signupsignin`; required. */
  policy?: string
}

export const azureb2c: OAuthPreset<AzureB2CConfig> = {
  name: "azureb2c",
  record: (config) => {
    const tenant = encodeURIComponent(requireKey("azureb2c", config, "tenant"))
    const host = `https://${tenant}.b2clogin.com`
    const base = `${host}/${tenant}.onmicrosoft.com/${encodeURIComponent(requireKey("azureb2c", config, "policy"))}`
    return {
      authorizationURL: `${base}/oauth2/v2.0/authorize`,
      tokenURL: `${base}/oauth2/v2.0/token`,
      // Without a resource scope B2C answers the code with an id_token and no access_token; the client id as a scope asks for one.
      scope: ["openid", "offline_access"],
      clientIdScope: true,
      tokenAuth: "client_secret_post",
      // A user flow has no userinfo endpoint; its issuer holds the tenant id, which the config does not, so iss is checked by host.
      async profile({ tokens, clientId }) {
        const claims = await idTokenClaims(tokens.id_token, `${base}/discovery/v2.0/keys`, { audience: clientId })
        if (typeof claims.iss !== "string" || !claims.iss.startsWith(`${host}/`))
          throw createError({ status: 401, message: "Invalid ID token: iss" })
        return claims
      },
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Azure AD B2C; `user` is the verified `id_token`'s claims. */
export function oauthAzureB2C(
  options: OAuthPresetOptions & AzureB2CConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(azureb2c, options)
}
