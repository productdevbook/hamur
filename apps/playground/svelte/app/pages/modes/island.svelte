<script module lang="ts">
  import type { PageMeta } from "hamur/app"

  export const meta = { hydrate: "islands" } satisfies PageMeta
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../../islands/Counter.svelte"
</script>

<article>
  <h1>Island page</h1>
  <Island component={Counter} props={{ start: 2 }} on="visible" />
</article>
