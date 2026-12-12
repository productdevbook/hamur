<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Children from "#app/islands/vue/Children"
</script>

<main>
  <h1>With a child</h1>
  <Island component={Children} props={{ start: 1 }} on="only"><p>child</p></Island>
</main>
