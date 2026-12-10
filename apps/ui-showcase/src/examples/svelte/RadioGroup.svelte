<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { Radio } from '@hamur/ui-svelte/radio'
  import { RadioGroup } from '@hamur/ui-svelte/radio-group'
  import { play } from '../play'

  const plans = ['free', 'pro', 'team']
  let plan = $state('pro')
  let locked = $state(false)
</script>

<div class="stack">
  <RadioGroup
    class="stack"
    name="plan"
    value={plan}
    readOnly={locked} {...play('RadioGroup', { onValueChange: (next: string) => (plan = next) })}
  >
    {#each plans as name (name)}
      <label class="row">
        <Radio.Root class="radio" value={name}>
          <Radio.Indicator class="radio-indicator" />
        </Radio.Root>
        {name}
      </label>
    {/each}
  </RadioGroup>
  <label class="row">
    <Checkbox.Root class="checkbox" onCheckedChange={(next: boolean) => (locked = next)}>
      <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
    </Checkbox.Root>
    Lock the choice
  </label>
  <p class="muted">Plan: {plan}</p>
</div>
