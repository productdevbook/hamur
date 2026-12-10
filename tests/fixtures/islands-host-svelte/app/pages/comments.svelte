<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import First from "#app/islands/vue/Fragment"
  import Second from "#app/islands/html/Commented"
</script>

<main>
  <h1>Comments</h1>
  <Island component={First} props={{ start: 1, label: "Fragment" }} />
  <Island component={Second} props={{ start: 2, label: "Commented" }} />
</main>
