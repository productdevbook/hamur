<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../islands/Counter.svelte"
  import { PAGE_TEXT } from "../heavy.ts"
</script>

<article>
  <h1>{PAGE_TEXT}</h1>
  <Island component={Counter} props={{ start: 2, label: "Likes" }} on="visible" />
</article>
