<script lang="ts">
  import { useRuntimeConfig } from "../index.ts"

  const config = useRuntimeConfig()
</script>

<p>{config.public.site} {config.app.baseURL} {config.app.buildAssetsDir}</p>
