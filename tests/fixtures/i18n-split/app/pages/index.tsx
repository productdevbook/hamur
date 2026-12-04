import { useI18n } from "@hamur/i18n/react"

export default function Home() {
  const { t } = useI18n()
  return (
    <main>
      <h1>{t("msg.001")}</h1>
      <p>{t("msg.002")}</p>
      <p>{t("msg.003")}</p>
    </main>
  )
}
