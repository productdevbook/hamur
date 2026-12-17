<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCompare as ImageComparePrimitive } from '@hamur/ui-vue/image-compare'
import { imageCompareLayerClassName } from '../../styles/image-compare.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageComparePrimitive.Before
    data-slot="image-compare-before"
    :class="cn(imageCompareLayerClassName, props.class)"
  >
    <slot />
  </ImageComparePrimitive.Before>
</template>
