<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" id="only-svelte" data-marker="marker-only-svelte" onclick={() => count++}
  >{`Only svelte ${count}`}</button
>
