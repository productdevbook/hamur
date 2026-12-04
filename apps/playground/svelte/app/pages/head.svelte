<script lang="ts">
  import { Link, useHead } from "@hamur/adapter-svelte"

  useHead({ title: "Head page" })
</script>

<main>
  <h1>Head</h1>
  <p>The tab title is "Head page · Hamur Svelte": the page wins over the layout's "Layout".</p>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
