<script module lang="ts">
  export const meta = { serverOnly: true }
</script>

<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<h1>Doc {route.params.slug}</h1>
