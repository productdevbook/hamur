<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="shown-svelte" data-marker="marker-shown-svelte" onclick={() => count++}
  >{`Shown svelte ${count}`}</button
>
