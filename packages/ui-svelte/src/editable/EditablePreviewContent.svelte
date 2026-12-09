<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('editable')!, (state, options) =>
    state.value === '' ? options.placeholder : state.value,
  )
</script>

{#if children}{@render children()}{:else}{text.value ?? ''}{/if}
