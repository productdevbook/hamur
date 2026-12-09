<script lang="ts">
  import { Slider } from '../../src/slider'

  let {
    thumbs = 1,
    controlled = false,
    value: valueProp,
    onValueChange,
    thumbProps = {},
    ...props
  }: {
    /** The number of thumbs to render. */
    thumbs?: number
    /** Holds the value in the fixture and passes it down, as a parent component would. */
    controlled?: boolean
    value?: number | readonly number[]
    onValueChange?: (value: any, details: any) => void
    thumbProps?: Record<string, unknown>
    [key: string]: unknown
  } = $props()

  // svelte-ignore state_referenced_locally
  let value = $state<number | readonly number[] | undefined>(valueProp)
</script>

{#snippet parts()}
  <Slider.Label data-testid="label">Volume</Slider.Label>
  <Slider.Value data-testid="value" />
  <Slider.Control data-testid="control">
    <Slider.Track data-testid="track">
      <Slider.Indicator data-testid="indicator" />
      {#each Array.from({ length: thumbs }, (_, i) => i) as index (index)}
        <Slider.Thumb data-testid={`thumb-${index}`} {...thumbProps} />
      {/each}
    </Slider.Track>
  </Slider.Control>
{/snippet}

{#if controlled}
  <Slider.Root
    data-testid="root"
    {value}
    onValueChange={(next, details) => {
      value = next
      onValueChange?.(next, details)
    }}
    {...props}
  >
    {@render parts()}
  </Slider.Root>
{:else}
  <Slider.Root data-testid="root" value={valueProp} {onValueChange} {...props}>
    {@render parts()}
  </Slider.Root>
{/if}
