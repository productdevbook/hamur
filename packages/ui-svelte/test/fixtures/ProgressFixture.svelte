<script lang="ts">
  import { Progress } from '../../src/progress'

  let {
    value = 30,
    format = undefined,
    locale = undefined,
    getAriaValueText = undefined,
    withLabel = true,
    withValueSnippet = false,
  }: {
    value?: number | null
    format?: Intl.NumberFormatOptions | undefined
    locale?: Intl.LocalesArgument | undefined
    getAriaValueText?: ((formattedValue: string, value: number | null) => string) | undefined
    withLabel?: boolean
    withValueSnippet?: boolean
  } = $props()
</script>

<Progress.Root data-testid="root" {value} {format} {locale} {getAriaValueText}>
  {#if withLabel}
    <Progress.Label data-testid="label">Loading</Progress.Label>
  {/if}
  <Progress.Track data-testid="track">
    <Progress.Indicator data-testid="indicator" />
  </Progress.Track>
  {#if withValueSnippet}
    <Progress.Value data-testid="value">
      {#snippet children(formattedValue, rawValue)}
        {formattedValue}|{rawValue}
      {/snippet}
    </Progress.Value>
  {:else}
    <Progress.Value data-testid="value" />
  {/if}
</Progress.Root>
