<script lang="ts">
  import type { ErrorPageProps } from "hamur/app"

  let { error }: { error: ErrorPageProps } = $props()
</script>

<main>
  <h1>Error page</h1>
  <p>{error.status}</p>
</main>
