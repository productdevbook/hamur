<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"
  import Card from "../components/Card.svelte"
  import "../styles/page.css"
</script>

<main>
  <h1 class="lead">Full</h1>
  <Card id="page-card" />
  <Link to="/terms">Terms</Link>
</main>

<style>
  .lead {
    text-indent: 19px;
  }
</style>
