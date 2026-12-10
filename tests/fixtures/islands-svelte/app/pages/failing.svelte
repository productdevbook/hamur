<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import BrowserBroken from "../islands/BrowserBroken.svelte"
  import Counter from "../islands/Counter.svelte"
</script>

<main>
  <h1>Failing</h1>
  <Island component={Counter} props={{ start: 1, label: "Svelte" }} />
  <Island component={BrowserBroken} props={{}} />
</main>
