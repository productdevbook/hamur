<script lang="ts">
  import { Link, useBlocker } from "@hamur/adapter-svelte"

  const dirty = () => (globalThis.document?.querySelector<HTMLTextAreaElement>('[name="k60-note"]')?.value ?? "") !== ""
  const blocker = useBlocker(dirty)
</script>

<main>
  <h1>K60 dirty</h1>
  <form>
    <textarea name="k60-note"></textarea>
  </form>
  <p><Link to="/about">K60 dirty leave</Link></p>
  {#if blocker.state === "blocked"}
    <div role="dialog">
      <p>Unsaved changes. Leave for {blocker.location?.path}?</p>
      <button type="button" onclick={() => blocker.reset()}>Stay</button>
      <button type="button" onclick={() => blocker.proceed()}>Leave</button>
    </div>
  {/if}
</main>
