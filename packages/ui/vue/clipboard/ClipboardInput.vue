<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Clipboard as ClipboardPrimitive } from '@hamur/ui-vue/clipboard'
import { clipboardInputClassName } from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ClipboardPrimitive.Input
    data-slot="clipboard-input"
    :class="cn(clipboardInputClassName, props.class)"
  />
</template>
