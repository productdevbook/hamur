<script module>
  export const meta = { layout: "matches" }
</script>

<script lang="ts">
  import { Link, Outlet, useRouter } from "@hamur/adapter-svelte"

  const router = useRouter()
</script>

<section>
  <h1>Matches</h1>
  <p><Link to="/matches/child">Matches child</Link></p>
  <p><Link to="/matches">Matches parent</Link></p>
  <button onclick={() => void router.refresh("matches:parent")}>Invalidate matches</button>
  <Outlet />
</section>
