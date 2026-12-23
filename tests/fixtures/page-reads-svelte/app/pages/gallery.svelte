<script module lang="ts">
  export const meta = { layout: false }
</script>

<script lang="ts">
  import { Link, Outlet } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Gallery</h1>
  <Link to="/picture/one">Open picture</Link>
  <Outlet name="modal" />
</main>
