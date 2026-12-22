import { param, read, useData } from "@hamur/adapter-preact"
import { useI18n } from "@hamur/i18n/preact"
import { loadPostsId } from "#server"

export const reads = { post: read(loadPostsId, { id: param("id") }) }

export default function Post() {
  const { t } = useI18n()
  const { post } = useData(reads)
  return (
    <main>
      <h1>{t("posts.title")}</h1>
      <p>{`Post ${post.id}`}</p>
      <p>{`Loader: ${post.greeting}`}</p>
    </main>
  )
}
