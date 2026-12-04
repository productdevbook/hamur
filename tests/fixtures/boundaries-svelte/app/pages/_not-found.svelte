<script lang="ts">
  import { useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<h1>{`Page not found ${error.value?.status}`}</h1>
