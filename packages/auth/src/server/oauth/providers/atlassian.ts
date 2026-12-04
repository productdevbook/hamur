import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const atlassian: OAuthPreset = {
  name: "atlassian",
  record: () => ({
    authorizationURL: "https://auth.atlassian.com/authorize",
    tokenURL: "https://auth.atlassian.com/oauth/token",
    userURL: "https://api.atlassian.com/me",
    scope: ["read:me"],
    tokenAuth: "client_secret_post",
    authorizationParams: { audience: "api.atlassian.com", prompt: "consent" },
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Atlassian; `user` is the `GET /me` profile. */
export function oauthAtlassian(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(atlassian, options)
}
