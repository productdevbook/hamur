<script lang="ts">
  import { ClientOnly, Link, useRoute } from "@hamur/adapter-svelte"

  let count = $state<number>(0)
  const route = useRoute()
</script>

<main>
  <h1>Hamur Svelte</h1>
  <p>Route: {route.path}</p>
  <button type="button" onclick={() => count++}>Count {count}</button>
  <ClientOnly>
    {#snippet fallback()}<p>Loading client</p>{/snippet}
    <p>Hydrated</p>
  </ClientOnly>
  <h2>Pages</h2>
  <nav>
    <Link to="/about">About</Link>
    <Link to="/blog/hello">Blog post</Link>
    <Link to="/head">Head</Link>
    <Link to="/async">Async</Link>
    <Link to="/state">State</Link>
    <Link to="/meta">Meta</Link>
    <Link to="/parent">Parent</Link>
    <Link to="/parent/child">Parent child</Link>
    <Link to="/typed">Typed routes</Link>
    <Link to="/rules">Route rules</Link>
  </nav>
  <h2>Errors and loading</h2>
  <nav>
    <Link to="/errors">Errors</Link>
    <Link to="/boundary">Boundary</Link>
    <Link to="/broken">Broken page</Link>
    <Link to="/slow">Slow page</Link>
  </nav>
  <h2>Data and forms</h2>
  <nav>
    <Link to="/functions">Functions</Link>
    <Link to="/database">Database</Link>
  </nav>
  <h2>Rendering modes</h2>
  <nav>
    <Link to="/modes/streamed">Streamed</Link>
    <Link to="/modes/spa">SPA</Link>
    <Link to="/modes/data-only">Data only</Link>
    <Link to="/modes/script-free">Script free</Link>
    <Link to="/modes/prerendered">Prerendered</Link>
    <Link to="/modes/cached">Cached</Link>
    <Link to="/modes/island">Island</Link>
    <Link to="/modes/server-only">Server only</Link>
    <Link to="/modes/server-island">Server island</Link>
  </nav>
  <h2>Modules</h2>
  <nav>
    <Link to="/icons">Icons</Link>
    <Link to="/image">Image</Link>
    <Link to="/fonts">Fonts</Link>
    <Link to="/styles">Styles</Link>
    <Link to="/seo">SEO</Link>
    <Link to="/og-image">OG image</Link>
    <Link to="/scripts">Scripts</Link>
    <Link to="/docs">Content</Link>
    <Link to="/i18n">Internationalization</Link>
  </nav>
  <p>The devtools toolbar is on in dev: press Alt+Shift+D to open its panel.</p>
</main>

<style>
  h1 {
    color: rebeccapurple;
  }
</style>
