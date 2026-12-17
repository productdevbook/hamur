<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxImageClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <LightboxPrimitive.Image
    :index="index"
    data-slot="lightbox-image"
    :class="cn(lightboxImageClassName, props.class)"
  />
</template>
