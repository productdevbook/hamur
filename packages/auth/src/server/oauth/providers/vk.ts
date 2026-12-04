import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetBaseOptions } from "./preset.ts"

export const vk: OAuthPreset = {
  name: "vk",
  record: () => ({
    authorizationURL: "https://id.vk.com/authorize",
    tokenURL: "https://id.vk.com/oauth2/auth",
    scope: ["vkid.personal_info", "email"],
    tokenAuth: "none",
    // VK ID binds the code to the device_id and state of its callback, and wants both back.
    tokenRequest: ({ event, url, headers, body, params }) => {
      body.set("device_id", params.get("device_id") ?? "")
      body.set("state", params.get("state") ?? "")
      return providerJSON(event, url, { method: "POST", headers, body }, "token request")
    },
    profile: ({ event, tokens, clientId }) =>
      providerJSON(
        event,
        "https://id.vk.com/oauth2/user_info",
        {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
          body: new URLSearchParams({ client_id: clientId, access_token: tokens.access_token }),
        },
        "user request",
      ),
    mapUser: (profile) => userOf(profile.user),
  }),
}

/** Sign in with VK ID, a public client with PKCE (no client secret); `user` is the `user` of `oauth2/user_info`. */
export function oauthVK(options: OAuthPresetBaseOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(vk, options)
}
