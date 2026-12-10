<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import First from "#app/islands/vue/Counter"
  import Second from "#app/islands/solid/Counter"
</script>

<main>
  <h1>Other</h1>
  <Island component={First} props={{ start: 11, label: "Vue" }} />
  <Island component={Second} props={{ start: 12, label: "Solid" }} />
</main>
