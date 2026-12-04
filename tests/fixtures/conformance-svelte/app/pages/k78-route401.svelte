<script module>
  import k78auth401 from "../middleware/k78auth401.ts"

  export const meta = { middleware: [k78auth401] }
</script>

<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>K78 route 401 page</h1>
  <p><Link to="/k78">K78 hub</Link></p>
</main>
