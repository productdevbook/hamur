<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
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

const suggestion = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

function stream(value: string) {
  clearTimeout(timer)
  const words = complete(value).match(/\s*\S+/g) ?? []
  let count = 0
  const step = () => {
    count += 1
    suggestion.value = words.slice(0, count).join('')
    if (count < words.length) timer = setTimeout(step, 120)
  }
  if (words.length > 0) timer = setTimeout(step, 400)
}
onUnmounted(() => clearTimeout(timer))

function take(next: string) {
  clearTimeout(timer)
  suggestion.value = next
}
</script>

<template>
  <InlineCompletion.Root
    class="inline-completion inline-completion-box"
    :suggestion="suggestion"
    @update:suggestion="take"
    v-bind="play('Root')"
  >
    <InlineCompletion.Input
      class="inline-completion-field"
      aria-label="Note"
      placeholder="Write a note"
      :min-rows="3"
      @input="stream(($event.target as HTMLTextAreaElement).value)"
      v-bind="play('Input')"
    />
    <InlineCompletion.Ghost class="inline-completion-ghost" v-bind="play('Ghost')" />
    <InlineCompletion.Accept class="inline-completion-accept" v-bind="play('Accept')">
      Accept
    </InlineCompletion.Accept>
  </InlineCompletion.Root>
</template>
