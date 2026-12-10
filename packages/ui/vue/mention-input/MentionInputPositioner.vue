<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputPositionerClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; sideOffset?: number }>(),
  {
    sideOffset: 4,
  },
)
</script>

<template>
  <MentionInputPrimitive.Positioner
    data-slot="mention-input-positioner"
    :side-offset="sideOffset"
    :class="cn(mentionInputPositionerClassName, props.class)"
  >
    <slot />
  </MentionInputPrimitive.Positioner>
</template>
