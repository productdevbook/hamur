<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatedImage as AnimatedImagePrimitive } from '@hamur/ui-vue/animated-image'
import { animatedImageClassName } from '../../styles/animated-image.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AnimatedImagePrimitive.Root
    data-slot="animated-image"
    :class="cn(animatedImageClassName, props.class)"
    ><slot
  /></AnimatedImagePrimitive.Root>
</template>
