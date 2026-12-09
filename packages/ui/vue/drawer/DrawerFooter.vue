<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { drawerFooterClassName } from '../../styles/drawer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="drawer-footer" :class="cn(drawerFooterClassName, props.class)">
    <slot />
  </div>
</template>
