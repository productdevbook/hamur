<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCompare as ImageComparePrimitive } from '@hamur/ui-vue/image-compare'
import { imageCompareClassName } from '../../styles/image-compare.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageComparePrimitive.Root
    data-slot="image-compare"
    :class="cn(imageCompareClassName, props.class)"
  >
    <slot />
  </ImageComparePrimitive.Root>
</template>
