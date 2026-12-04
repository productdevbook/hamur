<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import { useI18n } from "@hamur/i18n/svelte"

  const { t } = useI18n()
  const data = useData<{ id: string; greeting: string }>()
</script>

<main>
  <h1>{t("posts.title")}</h1>
  <p>Post {data.value.id}</p>
  <p>Loader: {data.value.greeting}</p>
</main>
