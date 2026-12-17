<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ImageCompare as ImageComparePrimitive } from '@hamur/ui-vue/image-compare'
import { imageCompareDividerClassName } from '../../styles/image-compare.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ImageComparePrimitive.Divider
    data-slot="image-compare-divider"
    :class="cn(imageCompareDividerClassName, props.class)"
  />
</template>
