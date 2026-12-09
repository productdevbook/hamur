/// <reference path="../env.d.ts" />
import type { HamurEvent } from "hamur/server"
import { assertStaticRead, requestHeaders } from "hamur/server/internal"
import { locales } from "#hamur/i18n/options"
import { negotiateAll } from "../runtime/negotiate.ts"
import type { LocaleInfo } from "../types.ts"

/** Every configured locale the request's `Accept-Language` matches, best first. */
export const preferredLocaleList = (event: HamurEvent): LocaleInfo[] => {
  assertStaticRead(event, 'the header "accept-language"')
  return negotiateAll(requestHeaders(event.request).get("accept-language"), locales)
}

/** The first of `preferredLocaleList(event)`. */
export const preferredLocale = (event: HamurEvent): LocaleInfo | undefined => preferredLocaleList(event)[0]
