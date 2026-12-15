<script lang="ts">
  import Card from "../components/Card.svelte"

  let count = $state(0)
</script>

<Card id="counter-card">
  <button type="button" id="counter" onclick={() => count++}>{`Count ${count}`}</button>
</Card>
