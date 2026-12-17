<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerSearchClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.Search
    data-slot="emoji-picker-search"
    :class="cn(emojiPickerSearchClassName, props.class)"
  />
</template>
