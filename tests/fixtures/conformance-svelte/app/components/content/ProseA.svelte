<script lang="ts">
  import type { Snippet } from "svelte"
  import { Link } from "@hamur/adapter-svelte"

  let { href = "#", children }: { href?: string; children?: Snippet } = $props()
</script>

{#if href.startsWith("/")}<Link to={href} data-prose-a="">{@render children?.()}</Link>{:else}<a {href} data-prose-a=""
    >{@render children?.()}</a
  >{/if}
