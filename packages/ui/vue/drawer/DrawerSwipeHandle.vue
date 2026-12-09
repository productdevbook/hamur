<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { drawerSwipeHandleClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="drawer-swipe-handle"
    aria-hidden="true"
    :class="cn(drawerSwipeHandleClassName, props.class)"
  >
    <slot />
  </div>
</template>
