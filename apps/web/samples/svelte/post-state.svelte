<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { getPost } from "#server"

  export const reads = { post: read(getPost, { slug: param("slug") }) }
</script>

<script lang="ts">
  import { useData, useHead, useState } from "@hamur/adapter-svelte"

  const data = useData(reads)
  const likes = useState("likes", 0)
  useHead(() => ({ title: data.value.post.title }))
</script>

<article>
  <h1>{data.value.post.title}</h1>
  <button type="button" onclick={() => likes.value++}>{likes.value} likes</button>
</article>
