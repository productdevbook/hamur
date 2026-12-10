<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputEmptyClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MentionInputPrimitive.Empty
    data-slot="mention-input-empty"
    :class="cn(mentionInputEmptyClassName, props.class)"
  >
    <slot />
  </MentionInputPrimitive.Empty>
</template>
