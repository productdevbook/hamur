<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<h1>Photo {route.params.id}</h1>
