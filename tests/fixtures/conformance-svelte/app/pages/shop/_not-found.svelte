<script lang="ts">
  import { useError } from "@hamur/adapter-svelte"

  const error = useError()
</script>

<h2>{`K61 shop not found ${error.value?.status}`}</h2>
