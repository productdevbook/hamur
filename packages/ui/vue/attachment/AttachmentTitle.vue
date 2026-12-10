<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { attachmentTitleClassName } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span data-slot="attachment-title" :class="cn(attachmentTitleClassName, props.class)">
    <slot />
  </span>
</template>
