<script lang="ts">
  import {
    Autocomplete,
    AutocompleteClear,
    AutocompleteCollection,
    AutocompleteEmpty,
    AutocompleteInput,
    AutocompleteInputGroup,
    AutocompleteItem,
    AutocompleteList,
    AutocompletePopup,
    AutocompletePortal,
    AutocompletePositioner,
    AutocompleteTrigger,
  } from '@hamur/ui/svelte/autocomplete/index.js'

  const tags = [
    'accessibility',
    'animation',
    'bug',
    'documentation',
    'feature',
    'performance',
    'refactor',
    'security',
  ]
</script>

<Autocomplete items={tags}>
  <AutocompleteInputGroup class="w-72 max-w-full">
    <AutocompleteInput aria-label="Tag" placeholder="Search tags" />
    <AutocompleteClear />
    <AutocompleteTrigger />
  </AutocompleteInputGroup>
  <AutocompletePortal>
    <AutocompletePositioner>
      <AutocompletePopup>
        <AutocompleteEmpty>No tags found.</AutocompleteEmpty>
        <AutocompleteList aria-label="Tags">
          <AutocompleteCollection>
            {#snippet children(tag: string)}
              <AutocompleteItem value={tag}>{tag}</AutocompleteItem>
            {/snippet}
          </AutocompleteCollection>
        </AutocompleteList>
      </AutocompletePopup>
    </AutocompletePositioner>
  </AutocompletePortal>
</Autocomplete>
