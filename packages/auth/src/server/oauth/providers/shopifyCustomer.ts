import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, requireKey, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface ShopifyCustomerConfig {
  /** The shop's numeric id, from the Customer Account API settings; required. */
  shopId?: string
}

const QUERY = "{ customer { id firstName lastName displayName emailAddress { emailAddress } } }"

export const shopifyCustomer: OAuthPreset<ShopifyCustomerConfig> = {
  name: "shopifyCustomer",
  record: (config) => {
    const shop = encodeURIComponent(requireKey("shopifyCustomer", config, "shopId"))
    return {
      authorizationURL: `https://shopify.com/authentication/${shop}/oauth/authorize`,
      tokenURL: `https://shopify.com/authentication/${shop}/oauth/token`,
      scope: ["openid", "email", "customer-account-api:full"],
      tokenAuth: "client_secret_basic",
      // The Customer Account API takes the bare access token, without "Bearer".
      profile: ({ event, tokens }) =>
        providerJSON(
          event,
          `https://shopify.com/${shop}/account/customer/api/2025-01/graphql`,
          {
            method: "POST",
            headers: {
              authorization: tokens.access_token,
              accept: "application/json",
              "content-type": "application/json",
            },
            body: JSON.stringify({ query: QUERY }),
          },
          "user request",
        ),
      mapUser: (profile) => userOf(profile.data?.customer),
    }
  },
}

/** Sign in a shop's customer with the Customer Account API; `user` is the GraphQL `customer`. */
export function oauthShopifyCustomer(
  options: OAuthPresetOptions & ShopifyCustomerConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(shopifyCustomer, options)
}
