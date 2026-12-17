<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useSlots } from 'vue'
import { EmojiPicker as EmojiPickerPrimitive } from '@hamur/ui-vue/emoji-picker'
import { emojiPickerSkinToneItemClassName } from '../../styles/emoji-picker.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

// The slots go to the Base UI part as they are, and only when written: a part left empty draws its own content, which a slot re-declared in this template would replace with nothing.
const slots = useSlots()

const element = () =>
  h(
    EmojiPickerPrimitive.SkinToneItem,
    {
      'data-slot': 'emoji-picker-skin-tone-item',
      class: cn(emojiPickerSkinToneItemClassName, props.class),
    },
    slots.default ? { default: slots.default } : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
