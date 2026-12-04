<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData<{ pages: Array<{ title: string; path: string }> }>()
</script>

<main>
  <h1>Content</h1>
  <ul>
    {#each data.value.pages as page (page.path)}
      <li><Link to={page.path}>{page.title}</Link></li>
    {/each}
  </ul>
</main>
