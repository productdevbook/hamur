<script lang="ts">
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  const produce = [
    {
      value: 'Fruits',
      items: [
        { value: 'apple', label: 'Apple' },
        { value: 'banana', label: 'Banana' },
        { value: 'orange', label: 'Orange' },
      ],
    },
    {
      value: 'Vegetables',
      items: [
        { value: 'broccoli', label: 'Broccoli' },
        { value: 'carrot', label: 'Carrot' },
        { value: 'spinach', label: 'Spinach' },
      ],
    },
  ]
</script>

<div class="field">
  <div id="listbox-produce-label" class="listbox-label">Produce</div>
  <Listbox.Root class="listbox" aria-labelledby="listbox-produce-label" {...play('Root')}>
    {#each produce as group, index (group.value)}
      <Listbox.Group class="listbox-group" {...play('Group')}>
        <Listbox.GroupLabel class="listbox-group-label" {...play('GroupLabel')}>{group.value}</Listbox.GroupLabel>
        {#each group.items as item (item.value)}
          <Listbox.Item value={item.value} class="listbox-item" {...play('Item')}>
            <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
            <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{item.label}</Listbox.ItemText>
          </Listbox.Item>
        {/each}
      </Listbox.Group>
      {#if index < produce.length - 1}
        <Listbox.Separator class="listbox-separator" {...play('Separator')} />
      {/if}
    {/each}
  </Listbox.Root>
</div>
