import { useData, read } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"
import { loadAbout } from "#server"

export const reads = { about: read(loadAbout) }

export default function About() {
  const { t } = useI18n()
  const { about: data } = useData(reads)
  return (
    <main>
      <h1>{t("about.title")}</h1>
      <p>{data.locale}</p>
    </main>
  )
}
