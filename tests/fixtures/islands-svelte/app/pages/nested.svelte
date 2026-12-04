<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Panel from "../islands/Panel.svelte"
</script>

<Island component={Panel} />
