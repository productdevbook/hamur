<script lang="ts">
  import type { Snippet } from "svelte"

  let { children, ...rest }: { children?: Snippet; [attribute: string]: unknown } = $props()
</script>

<ol {...rest}>{@render children?.()}</ol>
