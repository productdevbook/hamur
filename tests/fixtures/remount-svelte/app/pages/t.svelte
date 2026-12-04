<script lang="ts">
  import { Outlet } from "@hamur/adapter-svelte"

  let count = $state(0)
</script>

<section>
  <button type="button" onclick={() => count++}>Layout count {count}</button>
  <Outlet />
</section>
