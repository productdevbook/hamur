<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-vue/alphabet-index'
import { alphabetIndexBubbleClassName } from '../../styles/alphabet-index.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AlphabetIndexPrimitive.Bubble
    data-slot="alphabet-index-bubble"
    :class="cn(alphabetIndexBubbleClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </AlphabetIndexPrimitive.Bubble>
</template>
