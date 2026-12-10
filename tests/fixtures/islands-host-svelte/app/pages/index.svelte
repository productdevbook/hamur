<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import First from "#app/islands/vue/Counter"
  import Second from "#app/islands/solid/Counter"
</script>

<main>
  <h1>Svelte host</h1>
  <Island component={First} props={{ start: 1, label: "Vue" }} />
  <Island component={Second} props={{ start: 2, label: "Solid" }} />
</main>
