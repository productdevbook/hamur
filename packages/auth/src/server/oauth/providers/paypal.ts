import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const paypal: OAuthPreset = {
  name: "paypal",
  record: () => ({
    authorizationURL: "https://www.paypal.com/signin/authorize",
    tokenURL: "https://api-m.paypal.com/v1/oauth2/token",
    userURL: "https://api-m.paypal.com/v1/identity/openidconnect/userinfo?schema=openid",
    scope: ["openid", "profile", "email"],
    tokenAuth: "client_secret_basic",
    mapUser: (profile) => profile,
  }),
}

/** Sign in with PayPal; `user` is the OpenID userinfo. */
export function oauthPayPal(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(paypal, options)
}
