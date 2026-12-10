<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Clipboard as ClipboardPrimitive } from '@hamur/ui-vue/clipboard'
import { clipboardLabelClassName } from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ClipboardPrimitive.Label
    data-slot="clipboard-label"
    :class="cn(clipboardLabelClassName, props.class)"
  >
    <slot />
  </ClipboardPrimitive.Label>
</template>
