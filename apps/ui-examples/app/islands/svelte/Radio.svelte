<script lang="ts">
  import { Radio } from '@hamur/ui-svelte/radio'
  import { RadioGroup } from '@hamur/ui-svelte/radio-group'
  import { play } from './_play'

  let size = $state('medium')
</script>

<div class="stack">
  <RadioGroup class="stack" defaultValue="medium" onValueChange={(next: string) => (size = next)}>
    <label class="row">
      <Radio.Root class="radio" value="small" {...play('Root')}>
        <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
      </Radio.Root>
      Small
    </label>
    <label class="row">
      <Radio.Root class="radio" value="medium" {...play('Root')}>
        <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
      </Radio.Root>
      Medium
    </label>
    <label class="row">
      <Radio.Root class="radio" value="large" disabled {...play('Root')}>
        <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
      </Radio.Root>
      Large (sold out)
    </label>
  </RadioGroup>
  <p class="muted">Size: {size}</p>
</div>
