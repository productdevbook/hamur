<script lang="ts">
  import { clearError, useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<main>
  <h1>{error.value?.status} {error.value?.message}</h1>
  <button type="button" onclick={() => clearError({ redirect: "/" })}>Back home</button>
</main>
