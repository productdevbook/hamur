import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface MicrosoftConfig {
  /** `common` (default), `organizations`, `consumers` or a tenant id or domain. */
  tenant?: string
}

export const microsoft: OAuthPreset<MicrosoftConfig> = {
  name: "microsoft",
  record: ({ tenant = "common" }) => {
    const base = `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0`
    return {
      authorizationURL: `${base}/authorize`,
      tokenURL: `${base}/token`,
      userURL: "https://graph.microsoft.com/v1.0/me",
      scope: ["User.Read"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with a Microsoft account; `user` is the Graph `GET /me` profile. */
export function oauthMicrosoft(
  options: OAuthPresetOptions & MicrosoftConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(microsoft, options)
}
