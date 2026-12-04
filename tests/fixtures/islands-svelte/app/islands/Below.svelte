<script lang="ts">
  let { label }: { label: string } = $props()
  let count = $state(0)
</script>

<button type="button" id="below" onclick={() => count++}>{`${label} ${count}`}</button>
