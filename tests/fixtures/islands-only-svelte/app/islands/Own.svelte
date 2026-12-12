<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="own-svelte" data-marker="marker-own-svelte" onclick={() => count++}
  >{`Own svelte ${count}`}</button
>
