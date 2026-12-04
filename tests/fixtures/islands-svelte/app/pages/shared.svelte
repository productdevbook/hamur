<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../islands/Counter.svelte"
  import Shared from "../islands/Shared.svelte"
</script>

<article>
  <h1>Shared</h1>
  <Island component={Shared} props={{ name: "a" }}>
    <p id="slot">HAMUR_ISLAND_SLOT_MARKER_603 children</p>
    <Island component={Counter} props={{ start: 7, label: "Slotted" }} />
  </Island>
  <Island component={Shared} props={{ name: "b" }} />
</article>
