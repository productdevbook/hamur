<script module>
  import guest from "../middleware/guest.ts"

  export const meta = { middleware: [guest] }
</script>

<script lang="ts">
  import { Link, useLayout } from "@hamur/adapter-svelte"

  const layout = useLayout()
</script>

<main>
  <h1>Guest page</h1>
  <p>Layout {String(layout.value.name)}</p>
  <Link to="/">Home</Link>
</main>
