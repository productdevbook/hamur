<script lang="ts">
  import { NumberField } from '@hamur/ui-svelte/number-field'
  import { Slider } from '@hamur/ui-svelte/slider'

  const min = 0
  const max = 500
  // How many stays each equal slice of `min` to `max` has.
  const bins = [3, 5, 8, 12, 17, 22, 26, 24, 21, 18, 15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 4]
  const peak = Math.max(...bins)
  const width = (max - min) / bins.length
  // The price of each stay, spread over its slice.
  const prices = bins.flatMap((size, index) =>
    Array.from({ length: size }, (_, stay) =>
      Math.floor(min + width * (index + (stay + 0.5) / size)),
    ),
  )

  const format: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }
  const money = new Intl.NumberFormat('en-US', format)
  const price = (value: number) =>
    value === max ? `${money.format(value)} or more` : money.format(value)

  function summarize([low, high]: readonly number[]) {
    const count = prices.filter((value) => value >= low && value <= high).length
    return `${count} stays from ${money.format(low)} to ${price(high)}`
  }

  const fields = ['Minimum', 'Maximum']
  let range = $state([80, 260])
  let status = $state('')

  function commit(next: number | readonly number[]) {
    status = summarize(next as readonly number[])
  }

  function field(index: number, value: number | null) {
    if (value === null) {
      return false
    }
    const next = [...range]
    next[index] = value
    if (next[0] > next[1]) {
      return false
    }
    range = next
    return true
  }

  const text = (_: string, value: number) => price(value)
</script>

<div class="price-filter">
  <Slider.Root
    class="slider price-slider"
    value={range}
    onValueChange={(next) => (range = [...(next as readonly number[])])}
    onValueCommitted={commit}
    {min}
    {max}
    largeStep={50}
    locale="en-US"
    {format}
  >
    <div class="slider-head">
      <Slider.Label>Price per night</Slider.Label>
      <Slider.Value class="muted" />
    </div>
    <p class="muted price-summary">{summarize(range)}</p>
    <div class="price-histogram" aria-hidden="true">
      {#each ['price-bars', 'price-bars price-bars-selected'] as layer (layer)}
        <div class={layer}>
          {#each bins as size, index (index)}
            <span class="price-bar" style="height: {(size / peak) * 100}%"></span>
          {/each}
        </div>
      {/each}
    </div>
    <Slider.Control class="slider-control">
      <Slider.Track class="slider-track">
        <Slider.Indicator class="slider-indicator" />
        <Slider.Thumb index={0} aria-label="Minimum price" getAriaValueText={text} class="slider-thumb price-thumb" />
        <Slider.Thumb index={1} aria-label="Maximum price" getAriaValueText={text} class="slider-thumb price-thumb" />
      </Slider.Track>
    </Slider.Control>
  </Slider.Root>
  <div class="price-fields">
    {#each fields as label, index (label)}
      <NumberField.Root
        class="price-field"
        value={range[index]}
        min={index === 0 ? min : range[0]}
        max={index === 0 ? range[1] : max}
        locale="en-US"
        {format}
        onValueChange={(value: number | null) => field(index, value)}
        onValueCommitted={(value: number | null) => {
          if (field(index, value)) {
            commit(range)
          }
        }}
      >
        <span>{label}</span>
        <NumberField.Input class="input price-input" aria-label="{label} price" />
      </NumberField.Root>
    {/each}
  </div>
  <p class="price-status" role="status">{status}</p>
</div>
