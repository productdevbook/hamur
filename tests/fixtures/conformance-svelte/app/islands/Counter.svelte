<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="k70-counter" onclick={() => count++}>{`K70 counter ${count}`}</button>
