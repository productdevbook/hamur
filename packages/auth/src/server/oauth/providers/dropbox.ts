import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const dropbox: OAuthPreset = {
  name: "dropbox",
  record: () => ({
    authorizationURL: "https://www.dropbox.com/oauth2/authorize",
    tokenURL: "https://api.dropboxapi.com/oauth2/token",
    scope: ["account_info.read"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://api.dropboxapi.com/2/users/get_current_account",
        { method: "POST", headers: { authorization: `Bearer ${tokens.access_token}`, accept: "application/json" } },
        "user request",
      ),
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Dropbox; `user` is the `users/get_current_account` account. */
export function oauthDropbox(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(dropbox, options)
}
