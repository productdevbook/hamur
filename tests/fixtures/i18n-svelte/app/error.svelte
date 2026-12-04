<script lang="ts">
  import { useI18n } from "@hamur/i18n/svelte"
  import type { ErrorPageProps } from "hamur/app"

  let { error }: { error: ErrorPageProps } = $props()
  const { t } = useI18n()
</script>

<main>
  <h1>{error.status === 404 ? t("error.notFound") : t("error.failed")}</h1>
  <p>Status: {error.status}</p>
</main>
