<script lang="ts">
  let { start, label }: { start: number; label: string } = $props()
  let count = $state(start)
</script>

<button type="button" id="svelte-counter" onclick={() => count++}>{`${label} ${count}`}</button>
