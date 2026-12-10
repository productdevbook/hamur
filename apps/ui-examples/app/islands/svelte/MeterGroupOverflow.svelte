<script lang="ts">
  import { MeterGroup } from '@hamur/ui-svelte/meter-group'

  const categories = ['Rent', 'Food', 'Travel']
  const format: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }
  let travel = $state(200)
  const value = $derived([1200, 500, travel])
</script>

<div class="stack">
  <MeterGroup.Root class="range" {value} max={2000} {format}>
    <div class="range-head">
      <MeterGroup.Label>Spent of $2,000</MeterGroup.Label>
      <MeterGroup.Value class="muted range-group-value" />
    </div>
    <MeterGroup.Track class="range-track range-group-track">
      {#each categories as category, index (category)}
        <MeterGroup.Indicator class="range-group-fill" {index} />
      {/each}
    </MeterGroup.Track>
    <div class="range-group-legend">
      {#each categories as category, index (category)}
        <MeterGroup.Item class="range-group-item" {index}>
          <MeterGroup.ItemLabel>{category}</MeterGroup.ItemLabel>
          <MeterGroup.ItemValue class="muted" />
        </MeterGroup.Item>
      {/each}
    </div>
  </MeterGroup.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => (travel = 600)}>Book a trip</button>
    <button type="button" class="button" onclick={() => (travel = 200)}>Cancel the trip</button>
  </div>
</div>
