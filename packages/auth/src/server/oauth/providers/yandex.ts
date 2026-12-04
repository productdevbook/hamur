import type { HandlerContext } from "hamur/server"
import { providerJSON } from "../handler.ts"
import { presetHandler, type OAuthPreset, type OAuthPresetOptions } from "./preset.ts"

export const yandex: OAuthPreset = {
  name: "yandex",
  record: () => ({
    authorizationURL: "https://oauth.yandex.com/authorize",
    tokenURL: "https://oauth.yandex.com/token",
    scope: ["login:info", "login:email"],
    tokenAuth: "client_secret_post",
    profile: ({ event, tokens }) =>
      providerJSON(
        event,
        "https://login.yandex.ru/info?format=json",
        { headers: { authorization: `OAuth ${tokens.access_token}`, accept: "application/json" } },
        "user request",
      ),
    mapUser: (profile) => profile,
  }),
}

/** Sign in with Yandex; `user` is the `login.yandex.ru/info` profile. */
export function oauthYandex(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  return presetHandler(yandex, options)
}
