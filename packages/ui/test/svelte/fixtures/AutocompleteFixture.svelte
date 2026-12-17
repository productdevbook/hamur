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
  } from '../../../svelte/autocomplete'

  let { label, listLabel, tags }: { label: string; listLabel: string; tags: string[] } = $props()
</script>

<Autocomplete items={tags}>
  <AutocompleteInputGroup>
    <AutocompleteInput aria-label={label} />
    <AutocompleteClear />
    <AutocompleteTrigger />
  </AutocompleteInputGroup>
  <AutocompletePortal>
    <AutocompletePositioner>
      <AutocompletePopup>
        <AutocompleteEmpty>No tags found.</AutocompleteEmpty>
        <AutocompleteList aria-label={listLabel}>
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
