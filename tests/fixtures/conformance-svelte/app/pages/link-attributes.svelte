<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Link attributes</h1>
  <Link
    to="/about"
    replace
    prefetchOn="visibility"
    viewTransition
    pendingClass="busy"
    prefetchedClass="ready"
    scroll={false}
    prefetchDelay={150}
    mask="/"
    unmaskOnReload={false}>Attributes probe</Link
  >
</main>
