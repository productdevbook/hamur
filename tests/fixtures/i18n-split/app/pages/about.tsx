import { useI18n } from "@hamur/i18n/react"

export default function About() {
  const { t } = useI18n()
  return (
    <main>
      <h1>{t("msg.004")}</h1>
      <p>{t("msg.005")}</p>
    </main>
  )
}
