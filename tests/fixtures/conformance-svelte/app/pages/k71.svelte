<script lang="ts">
  import { useAction, useAsyncData } from "@hamur/adapter-svelte"
  import { k71Add, k71AddFresh, k71List } from "#server"

  const notes = useAsyncData(k71List)
  const add = useAction(k71Add)
  const fresh = useAction(k71AddFresh)
</script>

<main>
  <h1>K71</h1>
  <ul>
    {#each notes.data ?? [] as note, at (at)}
      <li>{note}</li>
    {/each}
  </ul>
  <p>Notes: {(notes.data ?? []).length}</p>
  <button type="button" onclick={() => void add.run("plain")}>Add note</button>
  <button type="button" onclick={() => void fresh.run("fresh")}>Add fresh note</button>
</main>
