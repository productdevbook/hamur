<script lang="ts">
  import { FileUpload } from '@hamur/ui-svelte/file-upload'
  import { PromptInput } from '@hamur/ui-svelte/prompt-input'
  import { play } from './_play'

  let last = $state<string | null>(null)
  function onSubmit(message: { text: string; files: File[] }) {
    const names = message.files.map((file) => file.name).join(', ')
    last = `${message.text || '(no text)'}${names ? ` with ${names}` : ''}`
  }
</script>

<div class="stack">
  <PromptInput.Root
    class="prompt-input prompt-input-attachments"
    submitMode="mod-enter"
    {...play('Root', { onSubmit })}
  >
    <FileUpload.Root class="prompt-input-files" multiple>
      <FileUpload.List class="prompt-input-file-list">
        {#snippet children(file: File)}
          <FileUpload.Item {file} class="prompt-input-file">
            <FileUpload.ItemName class="prompt-input-file-name" />
            <FileUpload.ItemRemove class="prompt-input-file-remove">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </FileUpload.ItemRemove>
          </FileUpload.Item>
        {/snippet}
      </FileUpload.List>
      <FileUpload.Trigger class="button">Attach</FileUpload.Trigger>
    </FileUpload.Root>
    <PromptInput.Input
      class="prompt-input-field"
      aria-label="Message"
      placeholder="Describe the files"
      {...play('Input')}
    />
    <PromptInput.Submit class="button" {...play('Submit')}>Send</PromptInput.Submit>
  </PromptInput.Root>
  <p class="muted">{last === null ? 'Nothing sent yet' : `Sent: ${last}`}</p>
</div>
