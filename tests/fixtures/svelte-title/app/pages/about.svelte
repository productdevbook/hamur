<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"

  let count = $state(0)
  let named = $state("About")
  useHead(() => ({ meta: [{ name: "count", content: String(count) }] }))
</script>

<svelte:head><title>{named}</title></svelte:head>

<h1>Us</h1>
<button onclick={() => count++}>More</button>
<button onclick={() => (named = "About us")}>Rename</button>
