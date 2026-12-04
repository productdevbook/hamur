<script lang="ts">
  import { Link, useHead } from "@hamur/adapter-svelte"

  useHead({ title: "About" })
</script>

<main>
  <h1>About</h1>
  <p>Edit <code>app/pages/about.svelte</code> and save to see this page change.</p>
  <Link to="/">Home</Link>
</main>
