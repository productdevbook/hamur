<script lang="ts">
  import { Link, Outlet, useData } from "@hamur/adapter-svelte"

  const data = useData()
</script>

<section>
  <h1>Parent</h1>
  <p>Parent data: {JSON.stringify(data.value)}</p>
  <p><Link to="/nested/child">Child</Link></p>
  <p><Link to="/nested">Parent</Link></p>
  <Outlet />
</section>
