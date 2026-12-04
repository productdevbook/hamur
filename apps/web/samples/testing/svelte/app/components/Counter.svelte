<script lang="ts">
  let { start = 0 }: { start?: number } = $props()
  let count = $derived(start)
</script>

<button type="button" onclick={() => (count += 1)}>{count}</button>
