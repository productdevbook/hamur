<script lang="ts">
  import { useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<h2>{`Fail boundary ${error.value?.status}`}</h2>
