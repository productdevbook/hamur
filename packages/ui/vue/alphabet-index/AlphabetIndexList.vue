<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-vue/alphabet-index'
import { alphabetIndexListClassName } from '../../styles/alphabet-index.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AlphabetIndexPrimitive.List
    data-slot="alphabet-index-list"
    :class="cn(alphabetIndexListClassName, props.class)"
  >
    <slot />
  </AlphabetIndexPrimitive.List>
</template>
