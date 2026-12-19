<script lang="ts">
  import "./tally.css"

  let { label }: { label: string } = $props()
  let count = $state(0)
</script>

<button class="tally" onclick={() => count++}>{label} {count}</button>
