<script lang="ts">
  import type { Snippet } from "svelte"
  import Badge from "./Badge.svelte"
  import "./card.css"

  let { id, children }: { id: string; children?: Snippet } = $props()
</script>

<section {id} class="card">
  <h2 class="card-title">Card</h2>
  <Badge />
  {@render children?.()}
</section>

<style>
  .card-title {
    text-indent: 13px;
  }
</style>
