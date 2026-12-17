<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxThumbnailClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <LightboxPrimitive.Thumbnail
    :index="index"
    data-slot="lightbox-thumbnail"
    :class="cn(lightboxThumbnailClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Thumbnail>
</template>
