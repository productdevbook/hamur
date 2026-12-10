import * as React from 'react'
import { Autocomplete } from '@hamur/ui-react/autocomplete'
import { TagsInput } from '@hamur/ui-react/tags-input'
import { play } from '../play'

const frameworks = ['angular', 'astro', 'next', 'nuxt', 'qwik', 'react', 'solid', 'svelte', 'vue']

export default function TagsInputSuggestionsExample() {
  const actionsRef = React.useRef<{ add(text: string): boolean } | null>(null)
  const [tags, setTags] = React.useState(['react'])
  const [typed, setTyped] = React.useState('')
  return (
    <TagsInput.Root
      className="tags-input"
      value={tags}
      inputValue={typed}
      actionsRef={actionsRef}
      {...play('Root', {
        onValueChange: (next: string[]) => setTags(next),
        onInputValueChange: (next: string) => setTyped(next),
      })}
    >
      <TagsInput.List className="tags-input-list" aria-label="Frameworks" {...play('List')}>
        {tags.map((tag) => (
          <TagsInput.Tag key={tag} value={tag} className="tags-input-tag" {...play('Tag')}>
            <TagsInput.TagContent className="tags-input-chip" {...play('TagContent')}>
              <TagsInput.TagText className="tags-input-text" {...play('TagText')} />
              <TagsInput.TagRemove className="tags-input-remove" {...play('TagRemove')}>
                <svg className="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </TagsInput.TagRemove>
            </TagsInput.TagContent>
          </TagsInput.Tag>
        ))}
      </TagsInput.List>
      <Autocomplete.Root
        items={frameworks.filter((framework) => !tags.includes(framework))}
        value={typed}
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
          render={<TagsInput.Input className="tags-input-input" {...play('Input')} />}
        />
        <Autocomplete.Portal>
          <Autocomplete.Positioner className="select-positioner" sideOffset={6}>
            <Autocomplete.Popup className="select-popup combobox-popup">
              <Autocomplete.Empty className="combobox-empty">
                No framework found.
              </Autocomplete.Empty>
              <Autocomplete.List className="select-list">
                <Autocomplete.Collection>
                  {(framework: string) => (
                    <Autocomplete.Item
                      key={framework}
                      value={framework}
                      className="select-item plain"
                    >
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
