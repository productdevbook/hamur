<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { CheckboxGroup } from '@hamur/ui-svelte/checkbox-group'
  import { play } from '../play'

  const apples = [
    { value: 'fuji-apple', label: 'Fuji' },
    { value: 'gala-apple', label: 'Gala' },
    { value: 'granny-smith-apple', label: 'Granny Smith' },
  ]
  let value = $state<string[]>([])
</script>

<CheckboxGroup
  aria-labelledby="apples-caption"
  class="checkbox-tree"
  allValues={apples.map((apple) => apple.value)}
  {value}
  {...play('CheckboxGroup', { onValueChange: (next: string[]) => (value = next) })}
>
  <label class="row" id="apples-caption">
    <Checkbox.Root class="checkbox" parent>
      <Checkbox.Indicator class="checkbox-indicator">
        <span class="checkbox-check">✓</span>
        <span class="checkbox-dash">–</span>
      </Checkbox.Indicator>
    </Checkbox.Root>
    Apples
  </label>
  {#each apples as apple (apple.value)}
    <label class="row nested">
      <Checkbox.Root class="checkbox" value={apple.value}>
        <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
      </Checkbox.Root>
      {apple.label}
    </label>
  {/each}
</CheckboxGroup>
