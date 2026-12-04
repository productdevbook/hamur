<script lang="ts">
  import { Link, useSnapshot } from "@hamur/adapter-svelte"

  let note: HTMLTextAreaElement | undefined
  useSnapshot("note", {
    capture: () => note?.value ?? "",
    restore: (value: string) => {
      if (note) note.value = value
    },
  })
</script>

<section>
  <h1>Snapshot</h1>
  <textarea name="snapshot-note" bind:this={note}></textarea>
  <p><Link to="/about">Leave snapshot</Link></p>
</section>
