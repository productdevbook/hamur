<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemActionsClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="item-actions" :class="cn(itemActionsClassName, props.class)">
    <slot />
  </div>
</template>
