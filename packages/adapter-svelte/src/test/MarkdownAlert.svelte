<script lang="ts">
  import type { Snippet } from "svelte"

  let { type, title, children }: { type: string; title?: Snippet; children?: Snippet } = $props()
</script>

<div data-type={type}><div class="title">{@render title?.()}</div><div class="body">{@render children?.()}</div></div>
