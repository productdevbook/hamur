<script lang="ts">
  import type { Snippet } from "svelte"

  let { type, title, children }: { type: string; title?: Snippet; children?: Snippet } = $props()
</script>

<div class="alert" data-type={type} role="note">
  <div class="alert-title">{@render title?.()}</div>
  <div class="alert-body">{@render children?.()}</div>
</div>
