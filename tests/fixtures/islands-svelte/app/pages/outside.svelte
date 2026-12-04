<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Plain from "../components/Plain.svelte"
</script>

<Island component={Plain} />
