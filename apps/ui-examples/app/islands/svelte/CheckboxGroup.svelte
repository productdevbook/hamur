<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { CheckboxGroup } from '@hamur/ui-svelte/checkbox-group'
  import { play } from './_play'

  const fruits = ['apple', 'banana', 'cherry']
  let value = $state<string[]>(['banana'])
</script>

<div class="stack">
  <CheckboxGroup
    class="stack"
    allValues={fruits}
    {value} {...play('CheckboxGroup', { onValueChange: (next: string[]) => (value = next) })}
  >
    <label class="row">
      <Checkbox.Root class="checkbox" parent>
        <Checkbox.Indicator class="checkbox-indicator"><span class="checkbox-check">✓</span><span class="checkbox-dash">–</span></Checkbox.Indicator>
      </Checkbox.Root>
      All fruit
    </label>
    {#each fruits as fruit (fruit)}
      <label class="row nested">
        <Checkbox.Root class="checkbox" value={fruit}>
          <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
        </Checkbox.Root>
        {fruit}
      </label>
    {/each}
  </CheckboxGroup>
  <p class="muted">Selected: {value.join(', ') || 'none'}</p>
</div>
