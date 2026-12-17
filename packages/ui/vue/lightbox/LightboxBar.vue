<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { lightboxBarClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="lightbox-bar" :class="cn(lightboxBarClassName, props.class)">
    <slot />
  </div>
</template>
