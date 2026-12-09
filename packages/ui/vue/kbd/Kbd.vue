<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { kbdClassName } from '../../styles/kbd.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <kbd data-slot="kbd" :class="cn(kbdClassName, props.class)">
    <slot />
  </kbd>
</template>
