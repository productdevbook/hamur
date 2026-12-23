<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"
  import type { Snippet } from "svelte"

  let { children }: { children: Snippet } = $props()
</script>

<nav>
  <Link to="/">Home</Link>
  <Link to="/about">About</Link>
  <Link to="/broken">Broken</Link>
</nav>
{@render children()}
