<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { drawerHeaderClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="drawer-header" :class="cn(drawerHeaderClassName, props.class)">
    <slot />
  </div>
</template>
