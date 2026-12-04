<script lang="ts">
  import { useRoute } from "../index.ts"

  const route = useRoute()
</script>

<p>{route.path} {JSON.stringify(route.state)} {route.key} {route.navigationType} {route.mask}</p>
