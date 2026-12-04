<script module lang="ts">
  import type { PageMeta } from "hamur/app"

  export const meta = { validate: (route) => /^\d+$/.test(String(route.params.id)) } satisfies PageMeta
</script>

<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<main>
  <h1>K63 validate</h1>
  <p>K63 validated id: {String(route.params.id)}</p>
</main>
