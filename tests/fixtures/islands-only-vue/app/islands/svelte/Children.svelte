<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="children-svelte" data-marker="marker-children-svelte" onclick={() => count++}
  >{`Children svelte ${count}`}</button
>
