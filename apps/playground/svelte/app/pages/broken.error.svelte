<script lang="ts">
  import { clearError, useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<main>
  <h1>{`Route boundary ${error.value?.status}`}</h1>
  <p>{error.value?.message}</p>
  <button type="button" onclick={() => clearError({ redirect: "/" })}>Leave</button>
</main>
