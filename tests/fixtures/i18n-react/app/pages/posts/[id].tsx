import { useData } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"

export default function Post() {
  const { t } = useI18n()
  const data = useData<{ id: string; greeting: string }>()
  return (
    <main>
      <h1>{t("posts.title")}</h1>
      <p>{`Post ${data.id}`}</p>
      <p>{`Loader: ${data.greeting}`}</p>
    </main>
  )
}
