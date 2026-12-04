<script module>
  export const meta = { layout: "k59" }
</script>

<script lang="ts">
  import { Link, Outlet, useRouter } from "@hamur/adapter-svelte"

  const router = useRouter()
</script>

<section>
  <h1>K59</h1>
  <p><Link to="/k59/child">K59 child</Link></p>
  <p><Link to="/k59">K59 parent</Link></p>
  <button onclick={() => void router.refresh("k59:a")}>Refresh a</button>
  <button onclick={() => void router.refresh()}>Refresh all</button>
  <Outlet />
</section>
