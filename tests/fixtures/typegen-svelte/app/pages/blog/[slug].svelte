<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { loadBlogSlug } from "#server"

  export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<h1>{data.value.post.slug}</h1>
