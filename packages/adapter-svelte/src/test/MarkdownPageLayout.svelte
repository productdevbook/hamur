<script lang="ts">
  import type { Snippet } from "svelte"
  import { useMarkdownPage } from "../index.ts"

  let { children }: { children?: Snippet } = $props()

  const page = useMarkdownPage()
</script>

<div>{page.value?.toc.map((link) => link.text).join("|") ?? "none"}{@render children?.()}</div>
