<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlphabetIndex as AlphabetIndexPrimitive } from '@hamur/ui-vue/alphabet-index'
import { alphabetIndexClassName } from '../../styles/alphabet-index.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AlphabetIndexPrimitive.Root
    data-slot="alphabet-index"
    :class="cn(alphabetIndexClassName, props.class)"
  >
    <slot />
  </AlphabetIndexPrimitive.Root>
</template>
