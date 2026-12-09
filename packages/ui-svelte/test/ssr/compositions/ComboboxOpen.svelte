<script lang="ts">
  import { Combobox } from '../../../src/combobox'

  const fruits = ['Apple', 'Banana', 'Orange']
</script>

<Combobox.Root defaultOpen items={fruits}>
  <Combobox.Label>Fruit</Combobox.Label>
  <Combobox.InputGroup>
    <Combobox.Input placeholder="e.g. Apple" />
    <Combobox.Clear />
    <Combobox.Trigger />
  </Combobox.InputGroup>
  <Combobox.Portal>
    <Combobox.Positioner sideOffset={4}>
      <Combobox.Popup>
        <Combobox.Empty>No fruits found.</Combobox.Empty>
        <Combobox.List>
          <Combobox.Collection>
            {#snippet children(item: string)}
              <Combobox.Item value={item}>
                <Combobox.ItemIndicator />
                {item}
              </Combobox.Item>
            {/snippet}
          </Combobox.Collection>
        </Combobox.List>
      </Combobox.Popup>
    </Combobox.Positioner>
  </Combobox.Portal>
</Combobox.Root>
