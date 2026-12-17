<script lang="ts">
  import { useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<p>Team failed {error.value?.status}</p>
