<script module lang="ts">
  export const meta = { serverOnly: true }
</script>

<script lang="ts">
  import Card from "../components/Card.svelte"
  import "../styles/page.css"
</script>

<main>
  <h1 class="lead">Terms HAMUR_SERVER_PAGE_MARKER</h1>
  <Card id="page-card" />
</main>

<style>
  .lead {
    text-indent: 19px;
  }
</style>
