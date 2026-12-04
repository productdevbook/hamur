<script lang="ts">
  import type { Snippet } from "svelte"

  let { children, ...rest }: { children?: Snippet; [attribute: string]: unknown } = $props()
</script>

<blockquote {...rest}>{@render children?.()}</blockquote>
