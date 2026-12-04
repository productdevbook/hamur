<script lang="ts">
  import { useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<h1>{`K61 page not found ${error.value?.status}`}</h1>
