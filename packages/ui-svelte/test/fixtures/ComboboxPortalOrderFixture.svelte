<script lang="ts">
  import { Combobox } from '../../src/combobox'

  let { host }: { host: HTMLElement } = $props()
</script>

<Combobox.Root items={['apple', 'banana']}>
  <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
  <Combobox.Portal container={host}>
    <Combobox.Positioner>
      <Combobox.Popup data-testid="popup">
        <Combobox.Input data-testid="input" />
        <Combobox.List>
          <Combobox.Collection>
            {#snippet children(item: string)}
              <Combobox.Item value={item}>{item}</Combobox.Item>
            {/snippet}
          </Combobox.Collection>
        </Combobox.List>
      </Combobox.Popup>
    </Combobox.Positioner>
  </Combobox.Portal>
</Combobox.Root>
