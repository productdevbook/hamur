<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { InlineCompletion } from '@hamur/ui-vue/inline-completion'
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
</script>

<template>
  <Field.Root name="reply" class="field inline-completion-box">
    <Field.Label>Reply</Field.Label>
    <InlineCompletion.Root
      class="inline-completion"
      :suggestion-action="suggestionAction"
      v-bind="play('Root')"
    >
      <InlineCompletion.Input
        class="inline-completion-field"
        :min-rows="3"
        :max-rows="8"
        v-bind="play('Input')"
      />
      <InlineCompletion.Ghost class="inline-completion-ghost" v-bind="play('Ghost')" />
      <InlineCompletion.Accept class="inline-completion-accept" v-bind="play('Accept')">
        Accept
      </InlineCompletion.Accept>
    </InlineCompletion.Root>
    <Field.Description class="muted">
      Start with “Thanks” or “Could”. Tab takes the suggestion, Ctrl or Cmd with → one word, Escape hides it.
    </Field.Description>
  </Field.Root>
</template>
