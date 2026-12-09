<script lang="ts">
  import { Autocomplete } from '../../src/autocomplete'

  let {
    rootProps = {},
    items = ['apple', 'apricot', 'banana'],
  }: {
    rootProps?: Record<string, any>
    items?: string[]
  } = $props()
</script>

<Autocomplete.Root {items} {...rootProps}>
  <Autocomplete.Input data-testid="input" />
  <span data-testid="value"><Autocomplete.Value /></span>
  <Autocomplete.Portal>
    <Autocomplete.Positioner>
      <Autocomplete.Popup>
        <Autocomplete.List>
          <Autocomplete.Collection>
            {#snippet children(item: string)}
              <Autocomplete.Item value={item} data-testid={`item-${item}`}>{item}</Autocomplete.Item>
            {/snippet}
          </Autocomplete.Collection>
        </Autocomplete.List>
      </Autocomplete.Popup>
    </Autocomplete.Positioner>
  </Autocomplete.Portal>
</Autocomplete.Root>
