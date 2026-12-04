<script lang="ts">
  import { onMount } from "svelte"

  let { run, after }: { run: () => void; after: () => void } = $props()

  const once = () => run()
  once()
  onMount(() => after())
</script>
