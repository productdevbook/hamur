<script module>
  export const meta = { layout: "styled" }
</script>

<script lang="ts">
  import { Link, useHead } from "@hamur/adapter-svelte"

  useHead({ title: "Styled one", meta: [{ name: "description", content: "Styled one page" }] })
</script>

<main>
  <h1>Styled one</h1>
  <p><Link to="/styled-two">Styled two</Link></p>
</main>
