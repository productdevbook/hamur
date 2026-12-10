<script lang="ts">
  import { Autocomplete } from '@hamur/ui-svelte/autocomplete'
  import { TagsInput } from '@hamur/ui-svelte/tags-input'
  import { play } from '../play'

  const frameworks = ['angular', 'astro', 'next', 'nuxt', 'qwik', 'react', 'solid', 'svelte', 'vue']

  const actionsRef: { current: { add(text: string): boolean } | null } = { current: null }
  let tags = $state(['react'])
  let typed = $state('')
  const suggestions = $derived(frameworks.filter((framework) => !tags.includes(framework)))
  function onTyped(next: string, details: { reason: string }) {
    if (details.reason === 'item-press') {
      actionsRef.current?.add(next)
      typed = ''
    } else {
      typed = next
    }
  }
</script>

{#snippet tagsInputInput(props: Record<string, unknown>)}
  <TagsInput.Input {...props} class="tags-input-input" {...play('Input')} />
{/snippet}

<TagsInput.Root
  class="tags-input"
  value={tags}
  inputValue={typed}
  {actionsRef}
  {...play('Root', {
    onValueChange: (next: string[]) => (tags = next),
    onInputValueChange: (next: string) => (typed = next),
  })}
>
  <TagsInput.List class="tags-input-list" aria-label="Frameworks" {...play('List')}>
    {#each tags as tag (tag)}
      <TagsInput.Tag value={tag} class="tags-input-tag" {...play('Tag')}>
        <TagsInput.TagContent class="tags-input-chip" {...play('TagContent')}>
          <TagsInput.TagText class="tags-input-text" {...play('TagText')} />
          <TagsInput.TagRemove class="tags-input-remove" {...play('TagRemove')}>
            <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </TagsInput.TagRemove>
        </TagsInput.TagContent>
      </TagsInput.Tag>
    {/each}
  </TagsInput.List>
  <Autocomplete.Root items={suggestions} value={typed} onValueChange={onTyped}>
    <Autocomplete.Input
      aria-label="Add a framework"
      placeholder="Add a framework"
      render={tagsInputInput}
    />
    <Autocomplete.Portal>
      <Autocomplete.Positioner class="select-positioner" sideOffset={6}>
        <Autocomplete.Popup class="select-popup combobox-popup">
          <Autocomplete.Empty class="combobox-empty">No framework found.</Autocomplete.Empty>
          <Autocomplete.List class="select-list">
            <Autocomplete.Collection>
              {#snippet children(framework: string)}
                <Autocomplete.Item value={framework} class="select-item plain">
                  {framework}
                </Autocomplete.Item>
              {/snippet}
            </Autocomplete.Collection>
          </Autocomplete.List>
        </Autocomplete.Popup>
      </Autocomplete.Positioner>
    </Autocomplete.Portal>
  </Autocomplete.Root>
</TagsInput.Root>
