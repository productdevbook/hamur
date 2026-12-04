import type { HandlerContext } from "hamur/server"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export interface GitLabConfig {
  /** A self-managed instance; default `https://gitlab.com`. */
  baseURL?: string
}

export const gitlab: OAuthPreset<GitLabConfig> = {
  name: "gitlab",
  record: ({ baseURL = "https://gitlab.com" }) => {
    const base = baseURL.replace(/\/+$/, "")
    return {
      authorizationURL: `${base}/oauth/authorize`,
      tokenURL: `${base}/oauth/token`,
      userURL: `${base}/api/v4/user`,
      scope: ["read_user"],
      tokenAuth: "client_secret_post",
      mapUser: (profile) => profile,
    }
  },
}

/** Sign in with GitLab; `user` is the `GET /api/v4/user` profile. */
export function oauthGitLab(
  options: OAuthPresetOptions & GitLabConfig,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(gitlab, options)
}
