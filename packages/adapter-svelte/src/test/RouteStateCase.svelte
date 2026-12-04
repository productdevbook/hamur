<script lang="ts">
  import { useRoute } from "../index.ts"

  const route = useRoute()
</script>

<p>{route.status}|{route.renderMode}|{route.error?.status ?? "none"}</p>
