<script module lang="ts">
  import { queryCollection } from "@hamur/content/query"
  import { read } from "@hamur/adapter-svelte"

  const listDocs = () => queryCollection<{ title: string; path: string }>("docs").select("title", "path").all()

  export const reads = { pages: read(listDocs) }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>Content</h1>
  <ul>
    {#each data.value.pages as page (page.path)}
      <li><Link to={page.path}>{page.title}</Link></li>
    {/each}
  </ul>
</main>
