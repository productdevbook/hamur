import { useData } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"

export default function About() {
  const { t } = useI18n()
  const data = useData<{ locale: string }>()
  return (
    <main>
      <h1>{t("about.title")}</h1>
      <p>{data.locale}</p>
    </main>
  )
}
