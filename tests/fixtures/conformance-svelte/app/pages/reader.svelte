<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  let show = $state(true)
  const result = useFetch<number>("/api/n")
</script>

<main>
  <button type="button" onclick={() => (show = !show)}>Toggle</button>
  {#if show}
    <p>Reader: {result.data ?? "none"}</p>
  {/if}
</main>
