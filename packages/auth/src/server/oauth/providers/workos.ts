import type { HandlerContext } from "hamur/server"
import { presetHandler, userOf, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const workos: OAuthPreset = {
  name: "workos",
  record: () => ({
    authorizationURL: "https://api.workos.com/user_management/authorize",
    tokenURL: "https://api.workos.com/user_management/authenticate",
    scope: [],
    tokenAuth: "client_secret_post",
    authorizationParams: { provider: "authkit" },
    mapUser: (_profile, tokens) => userOf(tokens.user),
  }),
}

/** Sign in with WorkOS AuthKit (`authorizationParams: { provider }` picks another); `user` is the `user` of the authenticate answer. */
export function oauthWorkOS(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(workos, options)
}
