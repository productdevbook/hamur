<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputGroupLabelClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MentionInputPrimitive.GroupLabel
    data-slot="mention-input-group-label"
    :class="cn(mentionInputGroupLabelClassName, props.class)"
  >
    <slot />
  </MentionInputPrimitive.GroupLabel>
</template>
