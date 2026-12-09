<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { attachmentGroupClassName } from '../../styles/attachment.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="attachment-group" :class="cn(attachmentGroupClassName, props.class)">
    <slot />
  </div>
</template>
