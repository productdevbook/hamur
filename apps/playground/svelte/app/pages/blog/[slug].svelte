<script lang="ts">
  import { Link, useData, useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
  const data = useData<{ title: string; at: number }>()
</script>

<main>
  <h1>Post {route.params.slug}</h1>
  <p>Route: {route.path}</p>
  <p>Data: {data.value.title} at {data.value.at}</p>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
