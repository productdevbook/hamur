import * as React from 'react'
import { FileUpload } from '@hamur/ui-react/file-upload'
import { PromptInput } from '@hamur/ui-react/prompt-input'
import { play } from './_play'

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function PromptInputAttachmentsExample() {
  const [last, setLast] = React.useState<string | null>(null)
  function onSubmit(message: { text: string; files: File[] }) {
    const names = message.files.map((file) => file.name).join(', ')
    setLast(`${message.text || '(no text)'}${names ? ` with ${names}` : ''}`)
  }
  return (
    <div className="stack">
      <PromptInput.Root
        className="prompt-input prompt-input-attachments"
        submitMode="mod-enter"
        {...play('Root', { onSubmit })}
      >
        <FileUpload.Root className="prompt-input-files" multiple>
          <FileUpload.List className="prompt-input-file-list">
            {(file: File) => (
              <FileUpload.Item file={file} className="prompt-input-file">
                <FileUpload.ItemName className="prompt-input-file-name" />
                <FileUpload.ItemRemove className="prompt-input-file-remove">
                  <RemoveIcon />
                </FileUpload.ItemRemove>
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.Trigger className="button">Attach</FileUpload.Trigger>
        </FileUpload.Root>
        <PromptInput.Input
          className="prompt-input-field"
          aria-label="Message"
          placeholder="Describe the files"
          {...play('Input')}
        />
        <PromptInput.Submit className="button" {...play('Submit')}>
          Send
        </PromptInput.Submit>
      </PromptInput.Root>
      <p className="muted">{last === null ? 'Nothing sent yet' : `Sent: ${last}`}</p>
    </div>
  )
}
