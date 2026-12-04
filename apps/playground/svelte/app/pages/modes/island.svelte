<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../../islands/Counter.svelte"
</script>

<article>
  <h1>Island page</h1>
  <Island component={Counter} props={{ start: 2 }} on="visible" />
</article>
