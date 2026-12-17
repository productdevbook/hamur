<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerCategoryClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Category
    data-slot="emoji-picker-category"
    :class="cn(emojiPickerCategoryClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.Category>
</template>
