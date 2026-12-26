<script setup lang="ts">
import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-vue/truncated-text'
import { truncatedTextTextClassName } from '../../styles/truncated-text.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TruncatedTextPrimitive.Text
    data-slot="truncated-text-text"
    :class="cn(truncatedTextTextClassName, props.class)"
  >
    <slot />
  </TruncatedTextPrimitive.Text>
</template>
