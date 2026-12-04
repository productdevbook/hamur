import type { I18nRuntime, Translator } from "@hamur/i18n"
import "hamur"

declare const t: Translator["t"]
declare const dynamic: Translator["dynamic"]
declare const i18n: I18nRuntime
declare const s: "open" | "closed"
declare const missing: "open" | "gone"
declare const key: string

t("home.hello", { name: "Ada" })
t("home.hello", { name: 3 })
t("home.title")
t("cart.items", { count: 3 })
t("posts.at", { at: new Date() })
t("status.pick", { s: "open" })
t("status.pick", { s: "anything" })
t(`status.${s}`)
// @ts-expect-error a key that does not exist
t("home.helo")
// @ts-expect-error a message with an argument needs it
t("home.hello")
// @ts-expect-error count is a number
t("cart.items", { count: "3" })
// @ts-expect-error status.gone is not a key
t(`status.${missing}`)
// @ts-expect-error a string key cannot be checked
t(key)
const fromCms: string = dynamic(key, { count: 3 })
dynamic("promo.title")

i18n.localePath("/", "fr")
// @ts-expect-error de is not a configured locale
i18n.localePath("/", "de")
