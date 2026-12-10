<script lang="ts">
  import { Select } from '../../../src/select'

  const fonts = [
    { value: 'sans', label: 'Sans-serif' },
    { value: 'serif', label: 'Serif' },
  ]
</script>

<Select.Root defaultOpen defaultValue="sans" items={fonts}>
  <Select.Label>Font</Select.Label>
  <Select.Trigger>
    <Select.Value />
    <Select.Icon />
  </Select.Trigger>
  <Select.Portal>
    <Select.Positioner sideOffset={8}>
      <Select.ScrollUpArrow />
      <Select.Popup>
        <Select.List>
          {#each fonts as font (font.value)}
            <Select.Item value={font.value}>
              <Select.ItemIndicator />
              <Select.ItemText>{font.label}</Select.ItemText>
            </Select.Item>
          {/each}
        </Select.List>
      </Select.Popup>
      <Select.ScrollDownArrow />
    </Select.Positioner>
  </Select.Portal>
</Select.Root>
