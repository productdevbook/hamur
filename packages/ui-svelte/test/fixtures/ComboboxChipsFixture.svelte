<script lang="ts">
  import { Combobox } from '../../src/combobox'

  let {
    rootProps = {},
    groups = [
      { value: 'Fruits', items: ['apple', 'banana'] },
      { value: 'Vegetables', items: ['carrot'] },
    ],
  }: {
    rootProps?: Record<string, any>
    groups?: { value: string; items: string[] }[]
  } = $props()
</script>

<Combobox.Root items={groups} multiple {...rootProps}>
  <Combobox.Chips data-testid="chips">
    <Combobox.Value>
      {#snippet children(value: string[])}
        {#each value as item (item)}
          <Combobox.Chip data-testid={`chip-${item}`}>
            {item}
            <Combobox.ChipRemove data-testid={`remove-${item}`} aria-label={`Remove ${item}`} />
          </Combobox.Chip>
        {/each}
      {/snippet}
    </Combobox.Value>
    <Combobox.Input data-testid="input" />
  </Combobox.Chips>
  <Combobox.Portal>
    <Combobox.Positioner>
      <Combobox.Popup>
        <Combobox.List>
          <Combobox.Collection>
            {#snippet children(group: { value: string; items: string[] })}
              <Combobox.Group items={group.items} data-testid={`group-${group.value}`}>
                <Combobox.GroupLabel data-testid={`label-${group.value}`}>
                  {group.value}
                </Combobox.GroupLabel>
                <Combobox.Collection>
                  {#snippet children(item: string)}
                    <Combobox.Item value={item} data-testid={`item-${item}`}>{item}</Combobox.Item>
                  {/snippet}
                </Combobox.Collection>
              </Combobox.Group>
            {/snippet}
          </Combobox.Collection>
        </Combobox.List>
      </Combobox.Popup>
    </Combobox.Positioner>
  </Combobox.Portal>
</Combobox.Root>
