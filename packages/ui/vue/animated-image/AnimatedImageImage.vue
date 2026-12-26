<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatedImage as AnimatedImagePrimitive } from '@hamur/ui-vue/animated-image'
import { animatedImageImageClassName } from '../../styles/animated-image.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AnimatedImagePrimitive.Image
    data-slot="animated-image-image"
    :class="cn(animatedImageImageClassName, props.class)"
  />
</template>
