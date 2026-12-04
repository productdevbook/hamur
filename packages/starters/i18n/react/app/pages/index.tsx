import { useHead } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"

export default function Home() {
  const { t, d } = useI18n()
  useHead({ title: t("home.title") })
  return (
    <main>
      <h1>{t("home.title")}</h1>
      <p>{t("home.hello", { name: "{{name}}" })}</p>
      <p>{t("home.visits", { count: 3 })}</p>
      <p>{d(Date.UTC(2026, 0, 2), { dateStyle: "long" })}</p>
    </main>
  )
}
