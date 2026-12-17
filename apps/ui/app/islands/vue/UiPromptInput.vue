<script setup lang="ts">
import { ref } from 'vue'
import { PromptInput, PromptInputInput, PromptInputSubmit } from '@hamur/ui/vue/prompt-input'

const sent = ref<string | null>(null)

const submitAction = async (message: { text: string }) => {
  sent.value = message.text
}
</script>

<template>
  <div class="flex w-md max-w-full flex-col gap-2">
    <PromptInput :submit-action="submitAction">
      <PromptInputInput aria-label="Message" placeholder="Ask anything" />
      <PromptInputSubmit />
    </PromptInput>
    <p class="text-sm text-muted-foreground" aria-live="polite">
      {{ sent ? `Sent: ${sent}` : 'Press Enter to send, Shift+Enter for a new line.' }}
    </p>
  </div>
</template>
