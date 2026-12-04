import { useData } from "@hamur/adapter-html"
import { useI18n } from "@hamur/i18n/html"

export default function Post(): string {
  const { t } = useI18n()
  const data = useData<{ id: string; greeting: string }>()
  return `<main><h1>${t("posts.title")}</h1><p>Post ${data.id}</p><p>Loader: ${data.greeting}</p></main>`
}
