<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { kbdGroupClassName } from '../../styles/kbd.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <kbd data-slot="kbd-group" :class="cn(kbdGroupClassName, props.class)">
    <slot />
  </kbd>
</template>
