import { useI18n } from "@hamur/i18n/react"

export default function Home() {
  const { t } = useI18n()
  return <h1>{t("home.title")}</h1>
}
