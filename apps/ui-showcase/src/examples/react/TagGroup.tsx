import * as React from 'react'
import { TagGroup } from '@hamur/ui-react/tag-group'
import { play } from '../play'

const initial = ['bug', 'docs', 'performance', 'good first issue']

export default function TagGroupExample() {
  const [labels, setLabels] = React.useState(initial)
  return (
    <div className="stack">
      <TagGroup.Root
        className="tag-group"
        aria-label="Labels"
        {...play('Root', {
          onRemove: (values: string[]) =>
            setLabels((current) => current.filter((label) => !values.includes(label))),
        })}
      >
        {labels.map((label) => (
          <TagGroup.Tag key={label} value={label} className="tag-group-tag" {...play('Tag')}>
            <TagGroup.TagContent className="tag-group-chip" {...play('TagContent')}>
              <TagGroup.TagText className="tag-group-text" {...play('TagText')} />
              <TagGroup.TagRemove className="tag-group-remove" {...play('TagRemove')}>
                <svg className="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </TagGroup.TagRemove>
            </TagGroup.TagContent>
          </TagGroup.Tag>
        ))}
        <TagGroup.Empty className="tag-group-empty" {...play('Empty')}>
          No labels.
        </TagGroup.Empty>
      </TagGroup.Root>
      <div>
        <button type="button" className="button" onClick={() => setLabels(initial)}>
          Reset labels
        </button>
      </div>
    </div>
  )
}
