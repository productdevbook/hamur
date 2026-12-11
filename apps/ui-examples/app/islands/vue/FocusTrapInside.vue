<script setup lang="ts">
import { ref } from 'vue'
import { FocusTrap } from '@hamur/ui-vue/focus-trap'

const open = ref(false)
const bold = ref(false)
const italic = ref(false)
const toolbar = ref<HTMLElement | null>(null)
</script>

<template>
  <div class="stack">
    <button class="button" type="button" @click="open = true">Write a note</button>
    <div v-if="open" class="focus-trap-editor">
      <div ref="toolbar" class="toolbar" role="toolbar" aria-label="Format">
        <button class="toolbar-button" type="button" :aria-pressed="bold" @click="bold = !bold">
          Bold
        </button>
        <button
          class="toolbar-button"
          type="button"
          :aria-pressed="italic"
          @click="italic = !italic"
        >
          Italic
        </button>
      </div>
      <FocusTrap
        class="focus-trap-region"
        :inside="() => [toolbar]"
        @active-change="(active: boolean) => !active && (open = false)"
      >
        <label class="field">
          <span class="select-label">Note</span>
          <textarea
            class="input focus-trap-textarea"
            :style="{
              fontWeight: bold ? 600 : undefined,
              fontStyle: italic ? 'italic' : undefined,
            }"
          />
        </label>
        <div class="actions">
          <button class="button" type="button" @click="open = false">Done</button>
        </div>
      </FocusTrap>
    </div>
  </div>
</template>
