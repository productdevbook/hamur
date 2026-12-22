<script lang="ts">
  import { Link, Outlet, useMatches } from "@hamur/adapter-svelte"

  const matches = useMatches()
  const data = $derived(matches.value.find((match) => match.name === "nested")?.data ?? null)
</script>

<section>
  <h1>Parent</h1>
  <p>Parent data: {JSON.stringify(data)}</p>
  <p><Link to="/nested/child">Child</Link></p>
  <p><Link to="/nested">Parent</Link></p>
  <Outlet />
</section>
