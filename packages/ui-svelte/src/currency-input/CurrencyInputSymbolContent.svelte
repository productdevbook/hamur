<script lang="ts">
  import type { Snippet } from 'svelte'
  import { usePartState } from '../internals/partState.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import type { CurrencyInputSymbolState } from './types'

  let { children }: { children?: Snippet<[CurrencyInputSymbolState]> | undefined } = $props()
  const state = usePartState<CurrencyInputSymbolState>(useInstance('currency-input')!, 'symbol')
</script>

{#if children}{@render children(state.value)}{:else}{state.value.symbol}{/if}
