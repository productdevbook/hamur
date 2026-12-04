import type { I18nRuntime } from "@hamur/i18n"
import { useApp, useRoute } from "@hamur/adapter-react"

export default function Home() {
  const { i18n } = useApp() as unknown as { i18n: I18nRuntime }
  const t = i18n.translator(i18n.localeOf(useRoute().path).code)
  return (
    <main>
      <h1>{t.t("home.title")}</h1>
      <p>{t.t("home.items", { count: 2 })}</p>
      <p>{t.t("home.greet", { name: "Ada" })}</p>
      <p>{t.t("layer.note")}</p>
      <p>{t.t("home.only", { name: "Ada" })}</p>
    </main>
  )
}
