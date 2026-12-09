<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { attachmentActionsClassName } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="attachment-actions" :class="cn(attachmentActionsClassName, props.class)">
    <slot />
  </div>
</template>
