<script lang="ts">
  import { Autocomplete } from '@hamur/ui-svelte/autocomplete'
  import { play } from '../play'

  const tags = ['feature', 'fix', 'bug', 'docs', 'internal', 'mobile', 'performance', 'release']
</script>

<Autocomplete.Root items={tags} {...play('Root')}>
  <label class="field">
    <span class="select-label">Search tags</span>
    <Autocomplete.Input class="input" placeholder="e.g. feature" {...play('Input')} />
  </label>
  <Autocomplete.Portal {...play('Portal')}>
    <Autocomplete.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
      <Autocomplete.Popup class="select-popup combobox-popup" {...play('Popup')}>
        <Autocomplete.Empty class="combobox-empty" {...play('Empty')}>No tags found.</Autocomplete.Empty>
        <Autocomplete.List class="select-list" {...play('List')}>
          <Autocomplete.Collection {...play('Collection')}>
            {#snippet children(tag: string)}
              <Autocomplete.Item value={tag} class="select-item plain" {...play('Item')}>{tag}</Autocomplete.Item>
            {/snippet}
          </Autocomplete.Collection>
        </Autocomplete.List>
      </Autocomplete.Popup>
    </Autocomplete.Positioner>
  </Autocomplete.Portal>
</Autocomplete.Root>
