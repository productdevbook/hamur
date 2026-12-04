<script lang="ts">
  import { onDestroy, type Snippet } from "svelte"

  let { children, log }: { children?: Snippet; log: string[] } = $props()
  log.push("create parent")
  onDestroy(() => log.push("destroy parent"))
</script>

{@render children?.()}
