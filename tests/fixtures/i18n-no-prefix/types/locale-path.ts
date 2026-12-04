import type { I18nRuntime } from "@hamur/i18n"
import "hamur"

declare const i18n: I18nRuntime

i18n.localePath("/about", "fr")
void i18n.setLocale("fr")
// @ts-expect-error de is not a configured locale
i18n.localePath("/about", "de")
// @ts-expect-error de is not a configured locale
void i18n.setLocale("de")
