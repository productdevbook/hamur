<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { loadPostsId } from "#server"

  export const reads = { post: read(loadPostsId, { id: param("id") }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import { useI18n } from "@hamur/i18n/svelte"

  const { t } = useI18n()
  const data = useData(reads)
</script>

<main>
  <h1>{t("posts.title")}</h1>
  <p>Post {data.value.post.id}</p>
  <p>Loader: {data.value.post.greeting}</p>
</main>
