<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemHeaderClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="item-header" :class="cn(itemHeaderClassName, props.class)">
    <slot />
  </div>
</template>
