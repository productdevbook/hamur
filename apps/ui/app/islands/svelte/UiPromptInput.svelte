<script lang="ts">
  import {
    PromptInput,
    PromptInputInput,
    PromptInputSubmit,
  } from '@hamur/ui/svelte/prompt-input/index.js'

  let sent = $state<string | null>(null)

  const submitAction = async (message: { text: string }) => {
    sent = message.text
  }
</script>

<div class="flex w-md max-w-full flex-col gap-2">
  <PromptInput {submitAction}>
    <PromptInputInput aria-label="Message" placeholder="Ask anything" />
    <PromptInputSubmit />
  </PromptInput>
  <p class="text-sm text-muted-foreground" aria-live="polite">
    {sent ? `Sent: ${sent}` : 'Press Enter to send, Shift+Enter for a new line.'}
  </p>
</div>
