<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerSkinToneClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <EmojiPickerPrimitive.SkinTone
    data-slot="emoji-picker-skin-tone"
    :class="cn(emojiPickerSkinToneClassName, props.class)"
  >
    <slot />
  </EmojiPickerPrimitive.SkinTone>
</template>
