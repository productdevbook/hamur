import * as React from 'react'
import { TagsInput } from '@hamur/ui-react/tags-input'
import { play } from '../play'

export default function TagsInputEditableExample() {
  const [emails, setEmails] = React.useState(['ada@example.com', 'grace@example.com'])
  return (
    <div className="stack">
      <TagsInput.Root
        className="tags-input"
        value={emails}
        editable
        {...play('Root', { onValueChange: (next: string[]) => setEmails(next) })}
      >
        <TagsInput.List className="tags-input-list" aria-label="Recipients" {...play('List')}>
          {emails.map((email) => (
            <TagsInput.Tag key={email} value={email} className="tags-input-tag" {...play('Tag')}>
              <TagsInput.TagContent className="tags-input-chip" {...play('TagContent')}>
                <TagsInput.TagText className="tags-input-text" {...play('TagText')} />
                <TagsInput.TagEditInput className="tags-input-edit" {...play('TagEditInput')} />
                <TagsInput.TagRemove className="tags-input-remove" {...play('TagRemove')}>
                  <svg className="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </TagsInput.TagRemove>
              </TagsInput.TagContent>
            </TagsInput.Tag>
          ))}
        </TagsInput.List>
        <TagsInput.Input
          className="tags-input-input"
          aria-label="Add a recipient"
          placeholder="Add a recipient"
          {...play('Input')}
        />
      </TagsInput.Root>
      <p className="muted">
        Press Enter on a recipient, or double-click it, to edit it; Enter saves and Escape cancels.
      </p>
      <p className="muted">To: {emails.join(', ') || 'nobody'}</p>
    </div>
  )
}
