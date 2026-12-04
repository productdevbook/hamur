<script lang="ts">
  let { label }: { label: string } = $props()
  let count = $state(0)
</script>

<button type="button" id="idle" onclick={() => count++}>{`${label} ${count}`}</button>
