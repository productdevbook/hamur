<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { attachmentDescriptionClassName } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span data-slot="attachment-description" :class="cn(attachmentDescriptionClassName, props.class)">
    <slot />
  </span>
</template>
