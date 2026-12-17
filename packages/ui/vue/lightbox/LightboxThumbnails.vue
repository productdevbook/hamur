<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxThumbnailsClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LightboxPrimitive.Thumbnails
    data-slot="lightbox-thumbnails"
    :class="cn(lightboxThumbnailsClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Thumbnails>
</template>
