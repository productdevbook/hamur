<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputPopupClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MentionInputPrimitive.Popup
    data-slot="mention-input-popup"
    :class="cn(mentionInputPopupClassName, props.class)"
  >
    <slot />
  </MentionInputPrimitive.Popup>
</template>
