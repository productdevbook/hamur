import { param, read, useData } from "@hamur/adapter-solid"
import { useI18n } from "@hamur/i18n/solid"
import { loadPostsId } from "#server"

export const reads = { post: read(loadPostsId, { id: param("id") }) }

export default function Post() {
  const { t } = useI18n()
  const data = useData(reads)
  return (
    <main>
      <h1>{t("posts.title")}</h1>
      <p>{`Post ${data().post.id}`}</p>
      <p>{`Loader: ${data().post.greeting}`}</p>
    </main>
  )
}
