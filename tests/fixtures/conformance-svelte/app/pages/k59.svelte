<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { loadK59 } from "#server"

  export const meta = { layout: "k59" }

  export const reads = { k59: read(loadK59) }
</script>

<script lang="ts">
  import { Link, Outlet, useRouter } from "@hamur/adapter-svelte"

  const router = useRouter()
</script>

<section>
  <h1>K59</h1>
  <p><Link to="/k59/child">K59 child</Link></p>
  <p><Link to="/k59">K59 parent</Link></p>
  <button onclick={() => void router.refresh(loadK59)}>Refresh a</button>
  <button onclick={() => void router.refresh()}>Refresh all</button>
  <Outlet />
</section>
