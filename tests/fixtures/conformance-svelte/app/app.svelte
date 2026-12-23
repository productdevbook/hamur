<script lang="ts">
  import { Link, LoadingIndicator, Outlet, useHead, useNavigation, useRoute } from "@hamur/adapter-svelte"

  useHead({ title: "Root", meta: [{ name: "x", content: "root" }] })
  const route = useRoute()
  const navigation = useNavigation()
  let count = $state(0)
</script>

<div class="root">
  <p>App root</p>
  <p>Root route: {route.name}</p>
  <button type="button" onclick={() => count++}>Root count: {count}</button>
  <nav>
    <Link to="/">Root home</Link>
    <Link to="/bare">Root bare</Link>
  </nav>
  <LoadingIndicator />
  <p id="k66-pending">{navigation.pending}</p>
  <Outlet />
</div>
