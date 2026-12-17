<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerViewportClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Viewport
    data-slot="emoji-picker-viewport"
    :class="cn(emojiPickerViewportClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.Viewport>
</template>
