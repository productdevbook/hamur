<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<main>
  <h1>K63 integer item</h1>
  <p>K63 id: {String(route.params.id)}</p>
</main>
