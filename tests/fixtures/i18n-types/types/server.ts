import type { I18nRuntime } from "@hamur/i18n"
import type { AppContext } from "hamur/app"
import { useLocale } from "@hamur/i18n/html"
import { useTranslation } from "@hamur/i18n/server"
import type { HamurEvent } from "hamur/server"

declare const event: HamurEvent
declare const i18n: I18nRuntime

const { locale, t } = await useTranslation(event)
export const code: "en" | "fr" | "ar" = locale.code
t("home.title")

const current = useLocale()
i18n.setLocale(current.code)
current.locales.map((other) => i18n.translator(other.code))
// @ts-expect-error de is not a configured locale
i18n.setLocale("de")

declare const app: AppContext
// @ts-expect-error the plugin provides a typed i18n runtime, not any
const notRuntime: string = app.i18n
