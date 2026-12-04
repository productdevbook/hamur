<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" onclick={() => count++}>{`Likes ${count}`}</button>
