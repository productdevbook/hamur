<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from '../play'

  const plans = [
    { value: 'free', label: 'Free' },
    { value: 'pro', label: 'Pro' },
    { value: 'team', label: 'Team' },
  ]
</script>

<div class="field">
  <div id="listbox-plan-label" class="listbox-label">Plan</div>
  <Listbox.Root
    class="listbox"
    readOnly
    defaultValue="pro"
    aria-labelledby="listbox-plan-label" {...play('Root')}
  >
    {#each plans as plan (plan.value)}
      <Listbox.Item value={plan.value} class="listbox-item" {...play('Item')}>
        <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
        <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{plan.label}</Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <p class="muted">Focus moves through the plans; the value stays Pro.</p>
</div>
