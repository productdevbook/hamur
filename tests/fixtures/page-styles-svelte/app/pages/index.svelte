<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Card from "../components/Card.svelte"
  import Counter from "../islands/Counter.svelte"
  import "../styles/page.css"
</script>

<main>
  <h1 class="lead">Home HAMUR_ISLAND_PAGE_MARKER</h1>
  <Card id="page-card" />
  <Island component={Counter} props={{}} />
</main>

<style>
  .lead {
    text-indent: 19px;
  }
</style>
