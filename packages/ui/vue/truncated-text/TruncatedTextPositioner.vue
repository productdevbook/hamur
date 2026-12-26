<script setup lang="ts">
import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-vue/truncated-text'
import { truncatedTextPositionerClassName } from '../../styles/truncated-text.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TruncatedTextPrimitive.Positioner
    data-slot="truncated-text-positioner"
    :class="cn(truncatedTextPositionerClassName, props.class)"
  >
    <slot />
  </TruncatedTextPrimitive.Positioner>
</template>
