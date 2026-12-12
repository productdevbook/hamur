<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="elsewhere-svelte" data-marker="marker-elsewhere-svelte" onclick={() => count++}
  >{`Elsewhere svelte ${count}`}</button
>
