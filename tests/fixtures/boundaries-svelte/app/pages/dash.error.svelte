<script lang="ts">
  import { clearError, useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<div>
  <h2>{`Dash boundary ${error.value?.status}`}</h2>
  <button type="button" onclick={() => clearError()}>Retry</button>
</div>
