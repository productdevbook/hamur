<script lang="ts">
  import { Link, Outlet } from "@hamur/adapter-svelte"

  let count = $state<number>(0)
</script>

<div class="root">
  <p><button type="button" onclick={() => count++}>App root count {count}</button></p>
  <nav>
    <Link to="/">Home</Link>
    <Link to="/about">About</Link>
  </nav>
  <Outlet />
</div>
