<script lang="ts">
  import type { Snippet } from "svelte"

  let { children, ...rest }: { children?: Snippet; [attribute: string]: unknown } = $props()
</script>

<ul {...rest}>{@render children?.()}</ul>
