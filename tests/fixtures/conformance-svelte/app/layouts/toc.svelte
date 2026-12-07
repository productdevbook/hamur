<script lang="ts">
  import type { Snippet } from "svelte"
  import { useMarkdownPage } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  const page = useMarkdownPage()
</script>

<div>
  <header>Toc layout</header>
  <p>Frontmatter title: {page.value?.frontmatter.title}</p>
  <p>Toc: {page.value?.toc.map((link) => link.text).join("|")}</p>
  {@render children?.()}
</div>
