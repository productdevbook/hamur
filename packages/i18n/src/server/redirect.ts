/// <reference path="../env.d.ts" />
import type { HamurEvent } from "hamur/server"
import * as options from "#hamur/i18n/options"
import { aliases, copies, missing, routes } from "#hamur/i18n/routes"
import { createMatcher } from "../runtime/match.ts"
import { redirectAnswer, type AllRedirectConfig, type RootRedirectConfig } from "../runtime/redirect.ts"

let root: RootRedirectConfig | undefined
let all: AllRedirectConfig | undefined

const rootConfig = (): RootRedirectConfig =>
  (root ??= {
    locales: options.locales,
    defaultLocale: options.defaultLocale,
    strategy: options.strategy,
    redirectToDefaultLocale: options.redirectToDefaultLocale,
    cookie: options.cookie,
    baseURL: options.baseURL,
  })

const allConfig = (): AllRedirectConfig =>
  (all ??= { ...rootConfig(), copies, matcher: createMatcher({ copies, routes, aliases }), missing })

/** The redirect step of the built-in door as a function, for an app that sets `detect.redirect: false` and lists its own middleware. */
export const i18nRedirect = (event: HamurEvent, mode: "root" | "all" = "root"): Response | undefined =>
  redirectAnswer(event, mode === "all" ? allConfig() : rootConfig())
