<script lang="ts">
  import { Link, useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<main>
  <h1>About</h1>
  <p>Route: {route.path}</p>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
