<script lang="ts">
  import { Link, Outlet, useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<section id="feed">
  <h1>Feed</h1>
  <p>Feed path {route.path}</p>
  <Link to="/photo/1">Open photo 1</Link>
  <Link to="/photo/2" mask="/photo/9">Open photo 2 masked</Link>
  <Outlet name="modal" />
</section>
