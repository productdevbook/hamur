<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { tableCaptionClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <caption data-slot="table-caption" :class="cn(tableCaptionClassName, props.class)">
    <slot />
  </caption>
</template>
