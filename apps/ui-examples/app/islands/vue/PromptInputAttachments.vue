<script setup lang="ts">
import { ref } from 'vue'
import { FileUpload } from '@hamur/ui-vue/file-upload'
import { PromptInput } from '@hamur/ui-vue/prompt-input'
import { play } from './_play'

const last = ref<string | null>(null)
function onSubmit(message: { text: string; files: File[] }) {
  const names = message.files.map((file) => file.name).join(', ')
  last.value = `${message.text || '(no text)'}${names ? ` with ${names}` : ''}`
}
</script>

<template>
  <div class="stack">
    <PromptInput.Root
      class="prompt-input prompt-input-attachments"
      submit-mode="mod-enter"
      v-bind="play('Root')"
      @submit="onSubmit"
    >
      <FileUpload.Root class="prompt-input-files" multiple>
        <FileUpload.List class="prompt-input-file-list">
          <template #item="file">
            <FileUpload.Item :file="file" class="prompt-input-file">
              <FileUpload.ItemName class="prompt-input-file-name" />
              <FileUpload.ItemRemove class="prompt-input-file-remove">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </FileUpload.ItemRemove>
            </FileUpload.Item>
          </template>
        </FileUpload.List>
        <FileUpload.Trigger class="button">Attach</FileUpload.Trigger>
      </FileUpload.Root>
      <PromptInput.Input
        class="prompt-input-field"
        aria-label="Message"
        placeholder="Describe the files"
        v-bind="play('Input')"
      />
      <PromptInput.Submit class="button" v-bind="play('Submit')">Send</PromptInput.Submit>
    </PromptInput.Root>
    <p class="muted">{{ last === null ? 'Nothing sent yet' : `Sent: ${last}` }}</p>
  </div>
</template>
