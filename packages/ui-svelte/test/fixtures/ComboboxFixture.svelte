<script lang="ts">
  import { Combobox } from '../../src/combobox'
  import FloatingPortal from '../../src/internals/FloatingPortal.svelte'

  let {
    rootProps = {},
    items = ['apple', 'banana', 'cherry'],
    portalled = false,
  }: {
    rootProps?: Record<string, any>
    items?: string[]
    /** Renders portalled content inside the popup, outside the list. */
    portalled?: boolean
  } = $props()
</script>

<Combobox.Root {items} {...rootProps}>
  <Combobox.Input data-testid="input" />
  <Combobox.Portal>
    <Combobox.Positioner>
      <Combobox.Popup data-testid="popup">
        <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
        <Combobox.List data-testid="list">
          <Combobox.Collection>
            {#snippet children(item: string)}
              <Combobox.Item value={item} data-testid={`item-${item}`}>{item}</Combobox.Item>
            {/snippet}
          </Combobox.Collection>
        </Combobox.List>
        {#if portalled}
          <FloatingPortal><div data-testid="portalled">Portalled content</div></FloatingPortal>
        {/if}
      </Combobox.Popup>
    </Combobox.Positioner>
  </Combobox.Portal>
</Combobox.Root>
