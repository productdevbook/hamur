<script lang="ts">
  import { clearError, useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<div>
  <h2>{`K61 dash boundary ${error.value?.status}`}</h2>
  <button type="button" onclick={() => clearError()}>K61 retry</button>
</div>
