<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Broken from "../../islands/Broken.svelte"
</script>

<article>
  <h1>Island page ok</h1>
  <Island component={Broken} props={{ label: "broken" }} />
</article>
