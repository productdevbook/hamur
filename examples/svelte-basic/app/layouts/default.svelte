<script lang="ts">
  import type { Snippet } from "svelte"
  import { Link, useHead } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()
  useHead({ htmlAttrs: { lang: "en" } })
</script>

<div>
  <header>
    <nav>
      <Link to="/">Home</Link>
      <Link to="/about">About</Link>
      <Link to="/blog/hello">Blog</Link>
    </nav>
  </header>
  {@render children?.()}
</div>
