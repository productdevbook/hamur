<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  interface Method {
    id: string
    name: string
    days: string
  }

  const methods: Method[] = [
    { id: 'standard', name: 'Standard', days: '5 to 7 days' },
    { id: 'express', name: 'Express', days: '2 days' },
    { id: 'overnight', name: 'Overnight', days: 'Next day' },
  ]
  // A copy, not the item itself: isItemEqualToValue matches it by id.
  let value = $state<Method>({ ...methods[1] })
</script>

<div class="field">
  <div id="listbox-method-label" class="listbox-label">Shipping method</div>
  <Listbox.Root
    class="listbox"
    name="shipping"
    {value}
    isItemEqualToValue={(item: Method, current: Method) => item.id === current.id}
    itemToStringValue={(item: Method) => item.id}
    aria-labelledby="listbox-method-label" {...play('Root', { onValueChange: (next: Method) => (value = next) })}
  >
    {#each methods as method (method.id)}
      <Listbox.Item value={method} label={method.name} class="listbox-item" {...play('Item')}>
        <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
        <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{method.name} <span class="muted">{method.days}</span></Listbox.ItemText>
      </Listbox.Item>
    {/each}
  </Listbox.Root>
  <p class="muted">Value: {value.name}. Submits shipping={value.id}</p>
</div>
