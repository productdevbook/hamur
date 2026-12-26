<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-vue/alphabet-index'
import { alphabetIndexItemClassName } from '../../styles/alphabet-index.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <AlphabetIndexPrimitive.Item
    :value="props.value"
    data-slot="alphabet-index-item"
    :class="cn(alphabetIndexItemClassName, props.class)"
  >
    <slot />
  </AlphabetIndexPrimitive.Item>
</template>
