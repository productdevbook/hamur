import { createSignal } from 'solid-js'
import { FileUpload } from '@hamur/ui-solid/file-upload'
import { PromptInput } from '@hamur/ui-solid/prompt-input'
import { play } from './_play'

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function PromptInputAttachmentsExample() {
  const [last, setLast] = createSignal<string | null>(null)
  function onSubmit(message: { text: string; files: File[] }) {
    const names = message.files.map((file) => file.name).join(', ')
    setLast(`${message.text || '(no text)'}${names ? ` with ${names}` : ''}`)
  }
  return (
    <div class="stack">
      <PromptInput.Root
        class="prompt-input prompt-input-attachments"
        submitMode="mod-enter"
        {...play('Root', { onSubmit })}
      >
        <FileUpload.Root class="prompt-input-files" multiple>
          <FileUpload.List class="prompt-input-file-list">
            {(file: File) => (
              <FileUpload.Item file={file} class="prompt-input-file">
                <FileUpload.ItemName class="prompt-input-file-name" />
                <FileUpload.ItemRemove class="prompt-input-file-remove">
                  <RemoveIcon />
                </FileUpload.ItemRemove>
              </FileUpload.Item>
            )}
          </FileUpload.List>
          <FileUpload.Trigger class="button">Attach</FileUpload.Trigger>
        </FileUpload.Root>
        <PromptInput.Input
          class="prompt-input-field"
          aria-label="Message"
          placeholder="Describe the files"
          {...play('Input')}
        />
        <PromptInput.Submit class="button" {...play('Submit')}>
          Send
        </PromptInput.Submit>
      </PromptInput.Root>
      <p class="muted">{last() === null ? 'Nothing sent yet' : `Sent: ${last()}`}</p>
    </div>
  )
}
