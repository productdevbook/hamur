<script module lang="ts">
  Object.assign(globalThis, { __lazyCounterLoaded: true })
</script>

<script lang="ts">
  let { start }: { start: number } = $props()
  let count = $state(start)
</script>

<button type="button" onclick={() => count++}>lazy-count: {count}</button>
