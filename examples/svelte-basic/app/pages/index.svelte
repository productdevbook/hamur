<script lang="ts">
  import { useHead, useRoute } from "@hamur/adapter-svelte"

  let count = $state<number>(0)
  const route = useRoute()
  useHead({ title: "Home" })
</script>

<main>
  <h1>svelte-basic</h1>
  <p>Route: {route.path}</p>
  <button type="button" onclick={() => count++}>Count {count}</button>
</main>
