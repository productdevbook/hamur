<script lang="ts">
  import type { Snippet } from 'svelte'
  import { usePartState } from '../internals/partState.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import type { MaskedInputGuideState } from './types'

  let { children }: { children?: Snippet<[MaskedInputGuideState]> | undefined } = $props()
  const state = usePartState<MaskedInputGuideState>(useInstance('masked-input')!, 'guide')
</script>

{#if children}{@render children(state.value)}{:else}<span data-typed="" style="visibility: hidden">{state.value.typed}</span><span data-remaining="">{state.value.remaining}</span>{/if}
