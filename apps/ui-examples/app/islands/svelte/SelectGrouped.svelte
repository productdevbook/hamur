<script lang="ts">
  import { Select } from '@hamur/ui-svelte/select'
  import { play } from './_play'

  const groupedProduce = [
    {
      value: 'Fruits',
      items: [
        { value: 'apple', label: 'Apple' },
        { value: 'banana', label: 'Banana' },
        { value: 'mango', label: 'Mango' },
        { value: 'kiwi', label: 'Kiwi' },
        { value: 'grape', label: 'Grape' },
        { value: 'orange', label: 'Orange' },
        { value: 'strawberry', label: 'Strawberry' },
        { value: 'watermelon', label: 'Watermelon' },
      ],
    },
    {
      value: 'Vegetables',
      items: [
        { value: 'broccoli', label: 'Broccoli' },
        { value: 'carrot', label: 'Carrot' },
        { value: 'cauliflower', label: 'Cauliflower' },
        { value: 'cucumber', label: 'Cucumber' },
        { value: 'kale', label: 'Kale' },
        { value: 'pepper', label: 'Bell pepper' },
        { value: 'spinach', label: 'Spinach' },
        { value: 'zucchini', label: 'Zucchini' },
      ],
    },
  ]
</script>

<Select.Root items={groupedProduce} {...play('Root')}>
  <div class="field">
    <Select.Label class="select-label" {...play('Label')}>Produce</Select.Label>
    <Select.Trigger class="select" {...play('Trigger')}>
      <Select.Value class="select-value" placeholder="Select produce" {...play('Value')} />
      <Select.Icon class="select-icon" {...play('Icon')} />
    </Select.Trigger>
  </div>
  <Select.Portal {...play('Portal')}>
    <Select.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
      <Select.Popup class="select-popup" {...play('Popup')}>
        <Select.ScrollUpArrow class="select-scroll-arrow" {...play('ScrollUpArrow')} />
        <Select.List class="select-list" {...play('List')}>
          {#each groupedProduce as group, index (group.value)}
            <Select.Group class="select-group" {...play('Group')}>
              <Select.GroupLabel class="select-group-label" {...play('GroupLabel')}>{group.value}</Select.GroupLabel>
              {#each group.items as item (item.value)}
                <Select.Item value={item.value} class="select-item" {...play('Item')}>
                  <Select.ItemIndicator class="select-item-indicator" {...play('ItemIndicator')}>✓</Select.ItemIndicator>
                  <Select.ItemText class="select-item-text" {...play('ItemText')}>{item.label}</Select.ItemText>
                </Select.Item>
              {/each}
            </Select.Group>
            {#if index < groupedProduce.length - 1}
              <Select.Separator class="select-separator" {...play('Separator')} />
            {/if}
          {/each}
        </Select.List>
        <Select.ScrollDownArrow class="select-scroll-arrow" {...play('ScrollDownArrow')} />
      </Select.Popup>
    </Select.Positioner>
  </Select.Portal>
</Select.Root>
