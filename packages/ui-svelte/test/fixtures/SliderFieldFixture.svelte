<script lang="ts">
  import { Field } from '../../src/field'
  import { Slider } from '../../src/slider'

  let {
    unrelatedRange = false,
    ...props
  }: {
    /** Renders a range input of another control before the thumb. */
    unrelatedRange?: boolean
    [key: string]: unknown
  } = $props()
</script>

<Field.Root>
  <Slider.Root defaultValue={50} {...props}>
    <Slider.Label data-testid="label">Volume</Slider.Label>
    <Slider.Control data-testid="control">
      {#if unrelatedRange}
        <input aria-label="Unrelated range" type="range" />
      {/if}
      <Slider.Thumb data-testid="thumb" />
    </Slider.Control>
  </Slider.Root>
</Field.Root>
