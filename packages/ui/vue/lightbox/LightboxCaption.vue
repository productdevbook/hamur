<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxCaptionClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <LightboxPrimitive.Caption
    :index="index"
    data-slot="lightbox-caption"
    :class="cn(lightboxCaptionClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Caption>
</template>
