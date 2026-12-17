<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxSlideClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <LightboxPrimitive.Slide
    :index="index"
    data-slot="lightbox-slide"
    :class="cn(lightboxSlideClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Slide>
</template>
