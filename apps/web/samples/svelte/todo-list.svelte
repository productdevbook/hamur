<script module lang="ts">
  import { read, searchParam } from "@hamur/adapter-svelte"
  import { pageTodos } from "#server"

  export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <ul>
    {#each data.value.page.items as todo (todo.id)}
      <li>{todo.title}</li>
    {/each}
  </ul>
  {#if data.value.page.nextCursor}
    <Link to={`/todos?cursor=${data.value.page.nextCursor}`}>Next page</Link>
  {:else}
    <p>That is every todo.</p>
  {/if}
</main>
