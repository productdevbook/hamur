<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerLoadingClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Loading
    data-slot="emoji-picker-loading"
    :class="cn(emojiPickerLoadingClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.Loading>
</template>
