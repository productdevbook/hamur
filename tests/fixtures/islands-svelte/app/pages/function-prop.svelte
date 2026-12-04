<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../islands/Counter.svelte"
</script>

<Island component={Counter} props={{ start: 0, label: "x", onClick: () => {} }} />
