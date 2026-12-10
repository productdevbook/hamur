<script lang="ts">
  import { Meter } from '../../src/meter'

  let {
    value = 30,
    min = 0,
    max = 100,
    format = undefined,
    locale = undefined,
    getAriaValueText = undefined,
    withLabel = true,
    withValueSnippet = false,
  }: {
    value?: number
    min?: number
    max?: number
    format?: Intl.NumberFormatOptions | undefined
    locale?: Intl.LocalesArgument | undefined
    getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
    withLabel?: boolean
    withValueSnippet?: boolean
  } = $props()
</script>

<Meter.Root data-testid="root" {value} {min} {max} {format} {locale} {getAriaValueText}>
  {#if withLabel}
    <Meter.Label data-testid="label">Storage</Meter.Label>
  {/if}
  <Meter.Track data-testid="track">
    <Meter.Indicator data-testid="indicator" />
  </Meter.Track>
  {#if withValueSnippet}
    <Meter.Value data-testid="value">
      {#snippet children(formattedValue, rawValue)}
        {formattedValue}|{rawValue}
      {/snippet}
    </Meter.Value>
  {:else}
    <Meter.Value data-testid="value" />
  {/if}
</Meter.Root>
