<script lang="ts">
  import { CurrencyInput } from '../../src/currency-input'

  let {
    rootProps = {},
    symbol = false,
    drawSymbol = false,
  }: { rootProps?: Record<string, unknown>; symbol?: boolean; drawSymbol?: boolean } = $props()
</script>

<CurrencyInput.Root data-testid="root" currency="USD" locale="en-US" {...rootProps}>
  {#if symbol}
    {#if drawSymbol}
      <CurrencyInput.Symbol data-testid="symbol">
        {#snippet children(state)}{state.symbol}|{state.side}|{state.negative}{/snippet}
      </CurrencyInput.Symbol>
    {:else}
      <CurrencyInput.Symbol data-testid="symbol" />
    {/if}
  {/if}
  <CurrencyInput.Input data-testid="input" aria-label="Amount" />
</CurrencyInput.Root>
