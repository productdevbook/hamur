<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Shown from "#app/islands/vue/Shown"
</script>

<main>
  <h1>Visible</h1>
  <Island component={Shown} props={{ start: 1 }} on="visible" />
</main>
