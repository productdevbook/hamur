<script lang="ts">
  import { Outlet } from "@hamur/adapter-svelte"

  let count = $state(0)
</script>

<div>
  <button type="button" onclick={() => count++}>Template count {count}</button>
  <Outlet />
</div>
