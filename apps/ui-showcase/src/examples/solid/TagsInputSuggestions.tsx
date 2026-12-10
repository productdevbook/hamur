import { createSignal, For } from 'solid-js'
import { Autocomplete } from '@hamur/ui-solid/autocomplete'
import { TagsInput } from '@hamur/ui-solid/tags-input'
import { play } from '../play'

const frameworks = ['angular', 'astro', 'next', 'nuxt', 'qwik', 'react', 'solid', 'svelte', 'vue']

export default function TagsInputSuggestionsExample() {
  const actionsRef: { current: { add(text: string): boolean } | null } = { current: null }
  const [tags, setTags] = createSignal(['react'])
  const [typed, setTyped] = createSignal('')
  return (
    <TagsInput.Root
      class="tags-input"
      value={tags()}
      inputValue={typed()}
      actionsRef={actionsRef}
      {...play('Root', {
        onValueChange: (next: string[]) => setTags(next),
        onInputValueChange: (next: string) => setTyped(next),
      })}
    >
      <TagsInput.List class="tags-input-list" aria-label="Frameworks" {...play('List')}>
        <For each={tags()}>
          {(tag) => (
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
          )}
        </For>
      </TagsInput.List>
      <Autocomplete.Root
        items={frameworks.filter((framework) => !tags().includes(framework))}
        value={typed()}
        onValueChange={(next: string, details) => {
          if (details.reason === 'item-press') {
            actionsRef.current?.add(next)
            setTyped('')
          } else {
            setTyped(next)
          }
        }}
      >
        <Autocomplete.Input
          aria-label="Add a framework"
          placeholder="Add a framework"
          render={(props: Record<string, any>) => (
            <TagsInput.Input {...props} class="tags-input-input" {...play('Input')} />
          )}
        />
        <Autocomplete.Portal>
          <Autocomplete.Positioner class="select-positioner" sideOffset={6}>
            <Autocomplete.Popup class="select-popup combobox-popup">
              <Autocomplete.Empty class="combobox-empty">No framework found.</Autocomplete.Empty>
              <Autocomplete.List class="select-list">
                <Autocomplete.Collection>
                  {(framework: string) => (
                    <Autocomplete.Item value={framework} class="select-item plain">
                      {framework}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.Collection>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </TagsInput.Root>
  )
}
