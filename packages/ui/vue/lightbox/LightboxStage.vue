<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { lightboxStageClassName } from '../../styles/lightbox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="lightbox-stage" :class="cn(lightboxStageClassName, props.class)">
    <slot />
  </div>
</template>
