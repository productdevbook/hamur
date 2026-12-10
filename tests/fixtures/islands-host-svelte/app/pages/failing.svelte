<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "#app/islands/vue/Counter"
  import VueBroken from "#app/islands/vue/Broken"
  import SolidBroken from "#app/islands/solid/Broken"

  let count = $state(0)
</script>

<main>
  <h1>Failing</h1>
  <button type="button" id="page-counter" onclick={() => count++}>{`Page ${count}`}</button>
  <Island component={Counter} props={{ start: 1, label: "Vue" }} />
  <Island component={VueBroken} props={{}} />
  <Island component={SolidBroken} props={{}} />
</main>
