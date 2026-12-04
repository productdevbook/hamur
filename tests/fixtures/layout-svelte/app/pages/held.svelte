<script module>
  import hold from "../middleware/hold.ts"

  export const meta = { middleware: [hold] }
</script>

<script lang="ts">
  import { Link, useLayout } from "@hamur/adapter-svelte"

  const layout = useLayout()
</script>

<main>
  <h1>Held page</h1>
  <p>Layout {String(layout.value.name)}</p>
  <Link to="/">Home</Link>
</main>
