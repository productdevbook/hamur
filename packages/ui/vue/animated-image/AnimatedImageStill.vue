<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatedImage as AnimatedImagePrimitive } from '@hamur/ui-vue/animated-image'
import { animatedImageStillClassName } from '../../styles/animated-image.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AnimatedImagePrimitive.Still
    data-slot="animated-image-still"
    :class="cn(animatedImageStillClassName, props.class)"
  />
</template>
