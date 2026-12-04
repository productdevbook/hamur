<script lang="ts">
  import { useAppUpdate } from "@hamur/adapter-svelte"
  import { usePwa } from "@hamur/pwa/svelte"

  const pwa = usePwa()
  const appUpdate = useAppUpdate()
</script>

{#if pwa.needRefresh}
  <p role="status">A new version is ready. <button onclick={() => pwa.update()}>Update</button></p>
{:else if appUpdate.available}
  <p role="status">The app changed on the server. The next link you click loads it.</p>
{:else if pwa.installable}
  <button onclick={() => pwa.install()}>Install the app</button>
{/if}
