<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Lightbox as LightboxPrimitive } from '@hamur/ui-vue/lightbox'
import {
  lightboxControlClassName,
  lightboxControlIconClassName,
  lightboxPreviousClassName,
} from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <LightboxPrimitive.Previous
    data-slot="lightbox-previous"
    :class="cn(lightboxControlClassName, lightboxPreviousClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="lightboxControlIconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </slot>
  </LightboxPrimitive.Previous>
</template>
