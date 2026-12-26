<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-vue/alphabet-index'
import { alphabetIndexSectionClassName } from '../../styles/alphabet-index.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <AlphabetIndexPrimitive.Section
    :value="props.value"
    data-slot="alphabet-index-section"
    :class="cn(alphabetIndexSectionClassName, props.class)"
  >
    <slot />
  </AlphabetIndexPrimitive.Section>
</template>
