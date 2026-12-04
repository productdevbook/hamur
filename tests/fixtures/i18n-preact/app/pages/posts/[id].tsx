import { useData } from "@hamur/adapter-preact"
import { useI18n } from "@hamur/i18n/preact"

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
