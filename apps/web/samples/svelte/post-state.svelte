<script lang="ts">
  import { useData, useHead, useState } from "@hamur/adapter-svelte"

  const data = useData<{ title: string }>()
  const likes = useState("likes", 0)
  useHead(() => ({ title: data.value.title }))
</script>

<article>
  <h1>{data.value.title}</h1>
  <button type="button" onclick={() => likes.value++}>{likes.value} likes</button>
</article>
