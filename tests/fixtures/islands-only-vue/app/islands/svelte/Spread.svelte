<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="spread-svelte" data-marker="marker-spread-svelte" onclick={() => count++}
  >{`Spread svelte ${count}`}</button
>
