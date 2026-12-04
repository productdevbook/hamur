<script module>
  export const meta = { layout: "styled" }
</script>

<script lang="ts">
  import { Link, useHead } from "@hamur/adapter-svelte"

  useHead({ title: "Styled two", meta: [{ name: "description", content: "Styled two page" }] })
</script>

<main>
  <h1>Styled two</h1>
  <p><Link to="/styled">Styled one</Link></p>
</main>
