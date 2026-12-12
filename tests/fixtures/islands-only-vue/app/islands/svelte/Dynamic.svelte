<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="dynamic-svelte" data-marker="marker-dynamic-svelte" onclick={() => count++}
  >{`Dynamic svelte ${count}`}</button
>
