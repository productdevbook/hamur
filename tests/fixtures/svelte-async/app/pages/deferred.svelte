<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const data = useData()
  const value = $derived(data.value as { slow: Promise<string> })
</script>

<main>
  <h1>Deferred</h1>
  <Await resolve={value.slow}>
    {#snippet fallback()}<p>waiting</p>{/snippet}
    {#snippet children(text)}<p id="slow">{text}</p>{/snippet}
  </Await>
</main>
