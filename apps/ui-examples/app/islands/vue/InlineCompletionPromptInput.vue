<script setup lang="ts">
import { ref } from 'vue'
import { InlineCompletion } from '@hamur/ui-vue/inline-completion'
import { PromptInput } from '@hamur/ui-vue/prompt-input'
import { play } from './_play'

const PHRASES = [
  'Thanks for the update, I will take a look today.',
  'Thanks for your patience while we look into it.',
  'Could you send me the steps to reproduce it?',
  'Could we move the call to Thursday afternoon?',
  'I have attached the notes from our meeting.',
]

function complete(value: string) {
  const start = value.split(/(?<=[.?!\n])\s*/).at(-1) ?? ''
  if (!start) return ''
  const match = PHRASES.find((phrase) => phrase.toLowerCase().startsWith(start.toLowerCase()))
  return match ? match.slice(start.length) : ''
}

const suggestionAction = ({ value }: { value: string }) => complete(value)
const sent = ref('')

function send(message: { text: string }) {
  sent.value = message.text
}
</script>

<template>
  <div class="inline-completion-box">
    <InlineCompletion.Root
      class="inline-completion"
      :suggestion-action="suggestionAction"
      v-bind="play('Root')"
    >
      <PromptInput.Root
        class="inline-completion-prompt"
        :submit-action="send"
      >
        <PromptInput.Input
          class="inline-completion-field"
          aria-label="Message"
          placeholder="Ask anything"
          :max-rows="6"
          v-bind="play('Input')"
        />
        <PromptInput.Submit class="button">Send</PromptInput.Submit>
      </PromptInput.Root>
      <InlineCompletion.Ghost class="inline-completion-ghost" v-bind="play('Ghost')" />
      <InlineCompletion.Accept class="inline-completion-accept" v-bind="play('Accept')">
        Accept
      </InlineCompletion.Accept>
    </InlineCompletion.Root>
    <p class="muted">{{ sent ? `Sent: ${sent}` : 'Start with “Thanks” or “Could”. Tab takes the suggestion, Enter sends what is typed.' }}</p>
  </div>
</template>
