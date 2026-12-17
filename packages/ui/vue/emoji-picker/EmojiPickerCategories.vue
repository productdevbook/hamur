<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerCategoriesClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Categories
    data-slot="emoji-picker-categories"
    :class="cn(emojiPickerCategoriesClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.Categories>
</template>
