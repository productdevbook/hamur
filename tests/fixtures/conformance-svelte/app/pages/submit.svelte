<script lang="ts">
  import { useAction } from "@hamur/adapter-svelte"
  import { saveSubmit } from "#server"

  const save = useAction(saveSubmit)
</script>

<main>
  <h1>Submit</h1>
  <button type="button" onclick={() => save.run({ title: "json" })}>Submit JSON</button>
  <p>Saved: {save.state?.saved ?? "none"}</p>
</main>
