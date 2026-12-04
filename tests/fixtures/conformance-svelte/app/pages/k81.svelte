<script lang="ts">
  import { useAction, useAsyncData } from "@hamur/adapter-svelte"
  import { can } from "hamur/app"
  import { k81Read, k81Toggle } from "#server"

  const note = useAsyncData(k81Read)
  const toggle = useAction(k81Toggle)
  const allowed = $derived.by(() => {
    void toggle.state
    return can("update", { type: "Document", id: "k81" })
  })
</script>

<main>
  <h1>K81</h1>
  <p>K81 note: {note.data ?? "none"}</p>
  <p>K81 locked: {toggle.state ?? "none"}</p>
  {#if allowed}
    <p><button type="button">K81 Rename</button></p>
  {/if}
  <p><button type="button" onclick={() => void toggle.run()}>K81 Toggle lock</button></p>
</main>
