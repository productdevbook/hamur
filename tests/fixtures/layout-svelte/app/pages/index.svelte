<script lang="ts">
  import { Link, useLayout } from "@hamur/adapter-svelte"

  const layout = useLayout()
</script>

<main>
  <h1>Home page</h1>
  <p>Layout {String(layout.value.name)}</p>
  <Link to="/guest">Guest</Link>
  <Link to="/held?late=1">Late</Link>
  <Link to="/held">Held</Link>
</main>
