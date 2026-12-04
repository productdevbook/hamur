<script lang="ts">
  import { Link, Outlet } from "@hamur/adapter-svelte"

  let count = $state<number>(0)
</script>

<div>
  <button type="button" onclick={() => count++}>Clicked {count}</button>
  <nav>
    <Link to="/">Home</Link>
    <Link to="/about">About</Link>
  </nav>
  <Outlet />
</div>
