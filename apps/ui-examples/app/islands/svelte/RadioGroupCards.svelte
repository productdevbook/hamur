<script lang="ts">
  import { Radio } from '@hamur/ui-svelte/radio'
  import { RadioGroup } from '@hamur/ui-svelte/radio-group'
  import { play } from './_play'

  const options = [
    { value: 'standard', title: 'Standard', detail: '5 to 7 days · Free' },
    { value: 'express', title: 'Express', detail: '2 days · $9' },
    { value: 'overnight', title: 'Overnight', detail: 'Next morning · $24' },
  ]
  let delivery = $state('standard')
</script>

<div class="stack">
  <RadioGroup
    class="stack"
    aria-label="Delivery speed"
    value={delivery}
    {...play('RadioGroup', { onValueChange: (next: string) => (delivery = next) })}
  >
    {#each options as option (option.value)}
      <label class="radio-card">
        <Radio.Root class="radio" value={option.value} aria-label={option.title} {...play('Root')}>
          <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
        </Radio.Root>
        <span class="radio-card-text">
          <span class="radio-card-title">{option.title}</span>
          <span class="muted">{option.detail}</span>
        </span>
      </label>
    {/each}
  </RadioGroup>
  <p class="muted">Delivery: {delivery}</p>
</div>
