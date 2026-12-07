<script lang="ts">
  import { useMarkdownPage } from "../index.ts"

  const page = useMarkdownPage()
</script>

<p>{String(page.value?.frontmatter.title ?? "none")}</p>
