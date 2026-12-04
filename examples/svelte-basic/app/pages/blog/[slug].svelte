<script lang="ts">
  import { Link, useData, useHead, useRoute } from "@hamur/adapter-svelte"
  import type { Route } from "./+types/[slug]"

  const route = useRoute()
  const data = useData<Route.Name>()
  useHead(() => ({ title: data.value.title }))
</script>

<main>
  <h1>{data.value.title}</h1>
  <p>Slug: {route.params.slug}</p>
  <p>Loaded at {data.value.loadedAt}</p>
  <Link to="/">Home</Link>
</main>
