<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { attachmentContentClassName } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="attachment-content" :class="cn(attachmentContentClassName, props.class)">
    <slot />
  </div>
</template>
