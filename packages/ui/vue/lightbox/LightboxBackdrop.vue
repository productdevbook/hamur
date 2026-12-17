<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxBackdropClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LightboxPrimitive.Backdrop
    data-slot="lightbox-backdrop"
    :class="cn(lightboxBackdropClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Backdrop>
</template>
