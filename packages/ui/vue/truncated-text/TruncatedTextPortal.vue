<script setup lang="ts">
import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-vue/truncated-text'
import { truncatedTextPortalClassName } from '../../styles/truncated-text.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TruncatedTextPrimitive.Portal
    data-slot="truncated-text-portal"
    :class="cn(truncatedTextPortalClassName, props.class)"
  >
    <slot />
  </TruncatedTextPrimitive.Portal>
</template>
