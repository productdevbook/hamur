<script lang="ts">
  import { useAnnouncer } from "@hamur/adapter-svelte"

  const announcer = useAnnouncer()
</script>

<main>
  <h1>K65 announce</h1>
  <button type="button" onclick={() => announcer.assertive("Saved")}>K65 save</button>
</main>
