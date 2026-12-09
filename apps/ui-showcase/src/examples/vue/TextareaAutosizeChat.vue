<script setup lang="ts">
import { ref } from 'vue'
import { TextareaAutosize } from '@hamur/ui-vue/textarea-autosize'
import { play } from '../play'

const messages = ref(['Is the build green?', 'Yes, all three browsers.'])
const draft = ref('')
const height = ref(0)
const list = ref<HTMLUListElement | null>(null)
const scrollDown = () => list.value?.scrollTo({ top: list.value.scrollHeight })
function onHeightChange(next: number) {
  height.value = next
  scrollDown()
}
function send() {
  if (!draft.value.trim()) return
  messages.value = [...messages.value, draft.value]
  draft.value = ''
  requestAnimationFrame(scrollDown)
}
</script>

<template>
  <div class="stack">
    <div class="textarea-autosize-chat">
      <ul ref="list" class="textarea-autosize-chat-list" aria-label="Messages">
        <li
          v-for="(message, index) in messages"
          :key="index"
          class="textarea-autosize-chat-message"
        >
          {{ message }}
        </li>
      </ul>
      <div class="textarea-autosize-chat-composer">
        <TextareaAutosize
          v-model:value="draft"
          class="textarea-autosize"
          aria-label="Message"
          placeholder="Write a message"
          :max-rows="4"
          v-bind="play('TextareaAutosize')"
          @height-change="onHeightChange"
        />
        <button class="button" type="button" @click="send">Send</button>
      </div>
    </div>
    <p class="muted textarea-autosize-height">Composer height: {{ Math.round(height) }} px</p>
  </div>
</template>
