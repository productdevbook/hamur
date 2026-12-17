<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxTitleClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LightboxPrimitive.Title
    data-slot="lightbox-title"
    :class="cn(lightboxTitleClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Title>
</template>
