import type { HandlerContext } from "hamur/server"
import { originOf, presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface GiteaConfig {
  /** A self-hosted instance; default `https://gitea.com`. */
  baseURL?: string
}

export const gitea: OAuthPreset<GiteaConfig> = {
  name: "gitea",
  record: ({ baseURL = "https://gitea.com" }) => {
    const base = originOf(baseURL)
    return {
      authorizationURL: `${base}/login/oauth/authorize`,
      tokenURL: `${base}/login/oauth/access_token`,
      userURL: `${base}/api/v1/user`,
      scope: ["read:user"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with Gitea; `user` is the `GET /api/v1/user` profile. */
export function oauthGitea(
  options: OAuthPresetOptions & GiteaConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(gitea, options)
}
