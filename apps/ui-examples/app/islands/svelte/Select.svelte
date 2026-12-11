<script lang="ts">
  import { Select } from '@hamur/ui-svelte/select'
  import { play } from './_play'

  const apples = [
    { label: 'Gala', value: 'gala' },
    { label: 'Fuji', value: 'fuji' },
    { label: 'Honeycrisp', value: 'honeycrisp' },
    { label: 'Granny Smith', value: 'granny-smith' },
    { label: 'Pink Lady', value: 'pink-lady' },
  ]
</script>

<Select.Root items={apples} {...play('Root')}>
  <div class="field">
    <Select.Label class="select-label" {...play('Label')}>Apple</Select.Label>
    <Select.Trigger class="select" {...play('Trigger')}>
      <Select.Value class="select-value" placeholder="Select apple" {...play('Value')} />
      <Select.Icon class="select-icon" {...play('Icon')} />
    </Select.Trigger>
  </div>
  <Select.Portal {...play('Portal')}>
    <Select.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
      <Select.Popup class="select-popup" {...play('Popup')}>
        <Select.ScrollUpArrow class="select-scroll-arrow" {...play('ScrollUpArrow')} />
        <Select.List class="select-list" {...play('List')}>
          {#each apples as apple (apple.value)}
            <Select.Item value={apple.value} class="select-item" {...play('Item')}>
              <Select.ItemIndicator class="select-item-indicator" {...play('ItemIndicator')}>✓</Select.ItemIndicator>
              <Select.ItemText class="select-item-text" {...play('ItemText')}>{apple.label}</Select.ItemText>
            </Select.Item>
          {/each}
        </Select.List>
        <Select.ScrollDownArrow class="select-scroll-arrow" {...play('ScrollDownArrow')} />
      </Select.Popup>
    </Select.Positioner>
  </Select.Portal>
</Select.Root>
