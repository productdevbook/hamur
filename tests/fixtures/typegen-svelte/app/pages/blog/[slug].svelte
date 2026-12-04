<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import type { Route } from "./+types/[slug]"

  const data = useData<Route.Name>()
</script>

<h1>{data.value.slug}</h1>
