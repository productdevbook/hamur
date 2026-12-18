<script lang="ts">
  import type { Snippet } from "svelte"
  import { Link } from "@hamur/adapter-svelte"
  import { isInternal } from "./internal.ts"

  let { href, children, ...rest }: { href?: string; children?: Snippet; [attribute: string]: unknown } = $props()
</script>

{#if isInternal(href)}<Link {...rest} to={href}>{@render children?.()}</Link>{:else}<a {href} {...rest}
    >{@render children?.()}</a
  >{/if}
