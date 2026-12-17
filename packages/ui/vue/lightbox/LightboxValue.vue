<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import { lightboxValueClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots() as { default?: Slot }

const element = () =>
  h(
    LightboxPrimitive.Value,
    { 'data-slot': 'lightbox-value', class: cn(lightboxValueClassName, props.class) },
    slots.default ? { default: slots.default } : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
