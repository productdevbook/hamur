<script lang="ts">
  import { Autocomplete } from '../../../src/autocomplete'

  const tags = ['feature', 'fix', 'docs']
</script>

<Autocomplete.Root defaultOpen items={tags}>
  <Autocomplete.Input placeholder="Search tags" />
  <Autocomplete.Portal>
    <Autocomplete.Positioner sideOffset={4}>
      <Autocomplete.Popup>
        <Autocomplete.Empty>No tags found.</Autocomplete.Empty>
        <Autocomplete.List>
          <Autocomplete.Collection>
            {#snippet children(tag: string)}
              <Autocomplete.Item value={tag}>{tag}</Autocomplete.Item>
            {/snippet}
          </Autocomplete.Collection>
        </Autocomplete.List>
      </Autocomplete.Popup>
    </Autocomplete.Positioner>
  </Autocomplete.Portal>
</Autocomplete.Root>
