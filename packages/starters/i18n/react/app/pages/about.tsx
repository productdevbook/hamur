import { useHead } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"

export default function About() {
  const { t } = useI18n()
  useHead({ title: t("about.title") })
  return (
    <main>
      <h1>{t("about.title")}</h1>
      <p>{t("about.text")}</p>
    </main>
  )
}
