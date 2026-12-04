import { useI18n } from "@hamur/i18n/react"

export default function Home() {
  const { t } = useI18n()
  return (
    <main>
      <h1>{t("home.title")}</h1>
      <p id="promo">{t.dynamic("promo.title")}</p>
    </main>
  )
}
