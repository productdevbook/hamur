<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxTriggerClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; index?: number }>()
</script>

<template>
  <LightboxPrimitive.Trigger
    :index="index"
    data-slot="lightbox-trigger"
    :class="cn(lightboxTriggerClassName, props.class)"
  >
    <slot />
  </LightboxPrimitive.Trigger>
</template>
