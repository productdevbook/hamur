import { createSignal, For } from 'solid-js'
import { TagGroup } from '@hamur/ui-solid/tag-group'
import { play } from '../play'

const initial = ['bug', 'docs', 'performance', 'good first issue']

export default function TagGroupExample() {
  const [labels, setLabels] = createSignal(initial)
  return (
    <div class="stack">
      <TagGroup.Root
        class="tag-group"
        aria-label="Labels"
        {...play('Root', {
          onRemove: (values: string[]) =>
            setLabels((current) => current.filter((label) => !values.includes(label))),
        })}
      >
        <For each={labels()}>
          {(label) => (
            <TagGroup.Tag value={label} class="tag-group-tag" {...play('Tag')}>
              <TagGroup.TagContent class="tag-group-chip" {...play('TagContent')}>
                <TagGroup.TagText class="tag-group-text" {...play('TagText')} />
                <TagGroup.TagRemove class="tag-group-remove" {...play('TagRemove')}>
                  <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </TagGroup.TagRemove>
              </TagGroup.TagContent>
            </TagGroup.Tag>
          )}
        </For>
        <TagGroup.Empty class="tag-group-empty" {...play('Empty')}>
          No labels.
        </TagGroup.Empty>
      </TagGroup.Root>
      <div>
        <button type="button" class="button" onClick={() => setLabels(initial)}>
          Reset labels
        </button>
      </div>
    </div>
  )
}
