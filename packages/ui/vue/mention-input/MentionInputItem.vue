<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputItemClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MentionInputPrimitive.Item
    data-slot="mention-input-item"
    :class="cn(mentionInputItemClassName, props.class)"
  >
    <slot />
  </MentionInputPrimitive.Item>
</template>
