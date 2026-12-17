<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerEmptyClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Empty
    data-slot="emoji-picker-empty"
    :class="cn(emojiPickerEmptyClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.Empty>
</template>
