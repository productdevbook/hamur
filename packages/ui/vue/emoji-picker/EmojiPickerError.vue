<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerErrorClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Error
    data-slot="emoji-picker-error"
    :class="cn(emojiPickerErrorClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.Error>
</template>
