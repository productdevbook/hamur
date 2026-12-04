<script lang="ts">
  import type { Snippet } from "svelte"

  let { children, ...rest }: { children?: Snippet; [attribute: string]: unknown } = $props()
</script>

<strong {...rest}>{@render children?.()}</strong>
