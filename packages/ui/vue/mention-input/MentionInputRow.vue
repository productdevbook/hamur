<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
import { mentionInputRowClassName } from '../../styles/mention-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MentionInputPrimitive.Row
    data-slot="mention-input-row"
    :class="cn(mentionInputRowClassName, props.class)"
  >
    <slot />
  </MentionInputPrimitive.Row>
</template>
