<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxPopupClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LightboxPrimitive.Popup
    data-slot="lightbox-popup"
    :class="cn(lightboxPopupClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Popup>
</template>
