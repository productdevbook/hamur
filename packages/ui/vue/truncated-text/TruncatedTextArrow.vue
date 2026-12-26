<script setup lang="ts">
import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-vue/truncated-text'
import { truncatedTextArrowClassName } from '../../styles/truncated-text.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TruncatedTextPrimitive.Arrow
    data-slot="truncated-text-arrow"
    :class="cn(truncatedTextArrowClassName, props.class)"
  >
    <slot />
  </TruncatedTextPrimitive.Arrow>
</template>
