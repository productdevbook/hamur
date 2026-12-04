<script lang="ts">
  import { onDestroy } from "svelte"

  let { log }: { log: string[] } = $props()
  log.push("create child")
  onDestroy(() => log.push("destroy child"))
</script>
