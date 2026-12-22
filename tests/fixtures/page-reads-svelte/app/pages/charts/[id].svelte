<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { getPost } from "#server"

  export const meta = { ssr: "data-only", layout: false }

  export const reads = { post: read(getPost, { id: param("id") }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>Chart of {data.value.post.title}</h1>
</main>
