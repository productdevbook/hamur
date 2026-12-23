<script lang="ts">
  import type { Snippet } from 'svelte'
  import { usePartState } from '../internals/partState.svelte'
  import { useInstance } from '../internals/primitive.svelte'
  import type { PaymentCardBrandState } from './types'

  let { children }: { children?: Snippet<[PaymentCardBrandState]> | undefined } = $props()
  const state = usePartState<PaymentCardBrandState>(useInstance('payment-card')!, 'brand')
</script>

{#if children}{@render children(state.value)}{:else}{state.value.label}{/if}
