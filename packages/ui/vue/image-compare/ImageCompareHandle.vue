<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCompare as ImageComparePrimitive } from '@hamur/ui-vue/image-compare'
import { imageCompareHandleClassName } from '../../styles/image-compare.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageComparePrimitive.Handle
    data-slot="image-compare-handle"
    :class="cn(imageCompareHandleClassName, props.class)"
  >
    <slot />
  </ImageComparePrimitive.Handle>
</template>
