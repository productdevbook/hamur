<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<div id="photo-modal">Photo modal {route.params.id}</div>
