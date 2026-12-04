<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  interface TodoPage {
    items: Array<{ id: number; title: string }>
    nextCursor: string | null
  }

  const data = useData<TodoPage>()
</script>

<main>
  <ul>
    {#each data.value.items as todo (todo.id)}
      <li>{todo.title}</li>
    {/each}
  </ul>
  {#if data.value.nextCursor}
    <Link to={`/todos?cursor=${data.value.nextCursor}`}>Next page</Link>
  {:else}
    <p>That is every todo.</p>
  {/if}
</main>
