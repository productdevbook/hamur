<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { itemContentClassName } from '../../styles/item.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="item-content" :class="cn(itemContentClassName, props.class)">
    <slot />
  </div>
</template>
